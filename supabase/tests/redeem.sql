-- redeem_offer, net settle, open_rewards, reply_queue (20261209000005_redeem.sql).
-- Always rolls back: success ends with error 'ALL_TESTS_PASSED'; any failure raises the failing assert.
do $$
declare
  ra uuid; rb uuid; cat uuid; dish uuid; sweet uuid;
  g1 uuid := gen_random_uuid(); g2 uuid := gen_random_uuid(); g3 uuid := gen_random_uuid();
  boss uuid := gen_random_uuid(); cook uuid := gen_random_uuid(); cookb uuid := gen_random_uuid();
  visit uuid; other uuid; ga uuid; gb uuid;
  o_pct uuid; o_exp uuid; o_far uuid; o_min uuid; o_fix uuid; o_free uuid; o_free2 uuid; o_spare uuid;
  err text; n int; r record;
begin
  insert into public.restaurants (slug, name, name_ar) values ('rdtest01', 'RD A', 'A') returning id into ra;
  insert into public.restaurants (slug, name, name_ar) values ('rdtest02', 'RD B', 'B') returning id into rb;
  insert into public.categories (restaurant_id, name) values (ra, 'RD cat') returning id into cat;
  insert into public.menu_items (restaurant_id, category_id, name, price_fils) values (ra, cat, 'Big', 10000) returning id into dish;
  insert into public.menu_items (restaurant_id, category_id, name, price_fils) values (ra, cat, 'Sweet', 3000) returning id into sweet;
  insert into auth.users (instance_id, id, aud, role, is_anonymous, email, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', u, 'authenticated', 'authenticated', true, null, now(), now()
  from unnest(array[g1, g2, g3]) u;
  insert into auth.users (instance_id, id, aud, role, is_anonymous, email, created_at, updated_at) values
    ('00000000-0000-0000-0000-000000000000', boss, 'authenticated', 'authenticated', false, 'boss@rdtest.test', now(), now()),
    ('00000000-0000-0000-0000-000000000000', cook, 'authenticated', 'authenticated', false, 'cook@rdtest.test', now(), now()),
    ('00000000-0000-0000-0000-000000000000', cookb, 'authenticated', 'authenticated', false, 'cookb@rdtest.test', now(), now());
  insert into public.staff_members (restaurant_id, user_id, role) values (ra, boss, 'owner'), (ra, cook, 'staff'), (rb, cookb, 'staff');
  insert into public.tables (restaurant_id, number, qr_slug) values (ra, 1, 'rdtest01a'), (ra, 2, 'rdtest01b');

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', g1, 'role', 'authenticated')::text, true);
  visit := (public.join_table('rdtest01a', 'Ada', null)->>'visit_id')::uuid;
  perform public.link_guest(visit, '+15550004521', 'Ada', null, true);
  perform public.place_order(gen_random_uuid(), json_build_array(json_build_object('item_id', dish, 'option_id', null, 'quantity', 1, 'expected_price', 10000))::jsonb, null, visit);
  perform public.request_bill(null, visit);
  perform public.leave_feedback(visit, 2, 'cold');
  perform set_config('request.jwt.claims', json_build_object('sub', g3, 'role', 'authenticated')::text, true);
  perform public.join_table('rdtest01a', 'Cy', null);
  perform public.leave_feedback(visit, 5, null);  -- unlinked rater: not in the queue
  perform set_config('request.jwt.claims', json_build_object('sub', g2, 'role', 'authenticated')::text, true);
  other := (public.join_table('rdtest01b', 'Bo', null)->>'visit_id')::uuid;
  perform public.link_guest(other, '+15550009999', 'Bo', null, true);
  execute 'reset role';
  update public.orders set status = 'served' where visit_id = visit;
  select id into ga from public.guests where restaurant_id = ra and phone = '+15550004521';
  select id into gb from public.guests where restaurant_id = ra and phone = '+15550009999';
  -- A linked guest who rated 5 at another, closed visit
  insert into public.visit_feedback (visit_id, restaurant_id, user_id, rating) values (other, ra, g2, 5);

  insert into public.offers (restaurant_id, guest_id, kind, percent, label) values (ra, ga, 'percent', 15, '15% off') returning id into o_pct;
  insert into public.offers (restaurant_id, guest_id, kind, percent, label, expires_at) values (ra, ga, 'percent', 10, 'old', now() - interval '1 day') returning id into o_exp;
  insert into public.offers (restaurant_id, guest_id, kind, percent, label) values (ra, gb, 'percent', 10, 'not here') returning id into o_far;
  insert into public.offers (restaurant_id, guest_id, kind, amount_fils, min_spend_fils, label) values (ra, ga, 'min_spend', 2000, 20000, 'big bill') returning id into o_min;
  insert into public.offers (restaurant_id, guest_id, kind, amount_fils, label) values (ra, ga, 'fixed', 9000, '90 off') returning id into o_fix;
  insert into public.offers (restaurant_id, guest_id, kind, item_id, label) values (ra, ga, 'free_item', sweet, 'Free sweet') returning id into o_free;
  insert into public.offers (restaurant_id, guest_id, kind, label) values (ra, ga, 'free_item', 'Free coffee') returning id into o_free2;
  insert into public.offers (restaurant_id, guest_id, kind, percent, label) values (ra, ga, 'percent', 50, 'spare') returning id into o_spare;

  execute 'set local role authenticated';
  -- Staff see rewards for seated guests, with only the last 4 phone digits
  perform set_config('request.jwt.claims', json_build_object('sub', cook, 'role', 'authenticated')::text, true);
  select count(*) into n from public.open_rewards() where visit_id = visit and not used;
  assert n = 6, 'pending unexpired rewards at the visit, got ' || n;
  select count(*) into n from public.open_rewards() where offer_id = o_exp;
  assert n = 0, 'expired hidden';
  select * into r from public.open_rewards() where offer_id = o_pct;
  assert r.phone_last4 = '4521' and r.guest_name = 'Ada', 'last 4 + name: ' || r.phone_last4;

  -- Guests can't call open_rewards or redeem
  perform set_config('request.jwt.claims', json_build_object('sub', g1, 'role', 'authenticated')::text, true);
  begin
    perform public.open_rewards();
    assert false, 'guest open_rewards must fail';
  exception when others then get stacked diagnostics err = message_text; assert err = 'FORBIDDEN', 'guest rewards got ' || err; end;
  begin
    perform public.redeem_offer(o_pct, visit, null);
    assert false, 'guest redeem must fail';
  exception when others then get stacked diagnostics err = message_text; assert err = 'FORBIDDEN', 'guest redeem got ' || err; end;

  -- Other restaurant's staff
  perform set_config('request.jwt.claims', json_build_object('sub', cookb, 'role', 'authenticated')::text, true);
  begin
    perform public.redeem_offer(o_pct, visit, null);
    assert false, 'B staff must fail';
  exception when others then get stacked diagnostics err = message_text; assert err = 'FORBIDDEN', 'B staff got ' || err; end;

  perform set_config('request.jwt.claims', json_build_object('sub', cook, 'role', 'authenticated')::text, true);
  n := public.redeem_offer(o_pct, visit, null);
  assert n = 1500, '15% of 10000, got ' || n;
  begin
    perform public.redeem_offer(o_pct, visit, null);
    assert false, 'double redeem';
  exception when others then get stacked diagnostics err = message_text; assert err = 'ALREADY_USED', 'double got ' || err; end;
  begin
    perform public.redeem_offer(o_exp, visit, null);
    assert false, 'expired';
  exception when others then get stacked diagnostics err = message_text; assert err = 'EXPIRED', 'expired got ' || err; end;
  begin
    perform public.redeem_offer(o_far, visit, null);
    assert false, 'not at visit';
  exception when others then get stacked diagnostics err = message_text; assert err = 'NOT_AT_VISIT', 'far got ' || err; end;
  begin
    perform public.redeem_offer(o_min, visit, null);
    assert false, 'min spend not met';
  exception when others then get stacked diagnostics err = message_text; assert err = 'NO_DISCOUNT', 'min got ' || err; end;
  begin
    perform public.redeem_offer(o_free2, visit, 0);
    assert false, 'zero discount';
  exception when others then get stacked diagnostics err = message_text; assert err = 'INVALID_DISCOUNT', 'zero got ' || err; end;

  -- A free item with no dish has no price: staff must type the amount, never the whole bill.
  begin
    perform public.redeem_offer(o_free2, visit, null);
    assert false, 'free item without dish needs an amount';
  exception when others then get stacked diagnostics err = message_text; assert err = 'INVALID_DISCOUNT', 'free no amount got ' || err; end;
  n := public.redeem_offer(o_free2, visit, 700);
  assert n = 700, 'free item without menu item takes the typed amount, got ' || n;
  n := public.redeem_offer(o_free, visit, 5000);
  assert n = 3000, 'free item capped at item price, got ' || n;
  n := public.redeem_offer(o_fix, visit, null);
  assert n = 4800, 'fixed capped by what is left of the bill (10000-1500-700-3000), got ' || n;
  begin
    perform public.redeem_offer(o_spare, visit, null);
    assert false, 'nothing left';
  exception when others then get stacked diagnostics err = message_text; assert err = 'NO_DISCOUNT', 'spare got ' || err; end;

  select count(*) into n from public.open_rewards() where visit_id = visit and used;
  assert n = 4, 'used rewards shown at their visit, got ' || n;

  perform public.record_payment(visit, 'cash');
  execute 'reset role';
  select settled_total_fils into n from public.visits where id = visit;
  assert n = 0, 'net settle, got ' || n;
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', cook, 'role', 'authenticated')::text, true);
  begin
    perform public.redeem_offer(o_spare, visit, null);
    assert false, 'after payment';
  exception when others then get stacked diagnostics err = message_text; assert err = 'ALREADY_PAID', 'paid got ' || err; end;

  -- Reply queue: owner only, linked raters, worst first, handled ones gone
  begin
    perform public.reply_queue();
    assert false, 'staff queue must fail';
  exception when others then get stacked diagnostics err = message_text; assert err = 'FORBIDDEN', 'staff queue got ' || err; end;
  perform set_config('request.jwt.claims', json_build_object('sub', boss, 'role', 'authenticated')::text, true);
  select count(*) into n from public.reply_queue();
  assert n = 2, 'two linked ratings, got ' || n;
  select * into r from public.reply_queue() limit 1;
  assert r.rating = 2 and r.phone = '+15550004521' and r.guest_id = ga and r.visit_count = 1 and r.note = 'cold', 'worst first';
  update public.visit_feedback set handled_at = now(), handled_action = 'thanked' where visit_id = other;
  select count(*) into n from public.reply_queue();
  assert n = 1, 'handled leaves the queue, got ' || n;

  -- An order cancelled after rewards were applied: discounts never exceed the bill, so settle is never negative.
  execute 'reset role';
  update public.orders set status = 'cancelled', cancel_reason = 'test', cancelled_at = now() where visit_id = visit;
  assert private.visit_discounts(visit) <= private.visit_total(visit), 'discounts capped at bill: ' || private.visit_discounts(visit) || '/' || private.visit_total(visit);

  raise exception 'ALL_TESTS_PASSED';
end $$;
