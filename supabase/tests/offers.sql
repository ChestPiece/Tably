-- Offers, reply columns, has_reward, per-phone limit (20261209000004_offers.sql).
-- Always rolls back: success ends with error 'ALL_TESTS_PASSED'; any failure raises the failing assert.
do $$
declare
  ra uuid; rb uuid;
  g1 uuid := gen_random_uuid(); g2 uuid := gen_random_uuid(); g3 uuid := gen_random_uuid();
  g4 uuid := gen_random_uuid(); g5 uuid := gen_random_uuid(); gb uuid := gen_random_uuid();
  boss uuid := gen_random_uuid(); cook uuid := gen_random_uuid();
  v1 uuid; v2 uuid; v3 uuid; v4 uuid; v5 uuid; vb uuid;
  guest_a uuid; guest_b uuid; off uuid; fb uuid;
  err text; res json; n int; exp timestamptz;
begin
  insert into public.restaurants (slug, name, name_ar) values ('oftest01', 'OF A', 'A') returning id into ra;
  insert into public.restaurants (slug, name, name_ar) values ('oftest02', 'OF B', 'B') returning id into rb;
  insert into auth.users (instance_id, id, aud, role, is_anonymous, email, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', u, 'authenticated', 'authenticated', true, null, now(), now()
  from unnest(array[g1, g2, g3, g4, g5, gb]) u;
  insert into auth.users (instance_id, id, aud, role, is_anonymous, email, created_at, updated_at) values
    ('00000000-0000-0000-0000-000000000000', boss, 'authenticated', 'authenticated', false, 'boss@oftest.test', now(), now()),
    ('00000000-0000-0000-0000-000000000000', cook, 'authenticated', 'authenticated', false, 'cook@oftest.test', now(), now());
  insert into public.staff_members (restaurant_id, user_id, role) values (ra, boss, 'owner'), (ra, cook, 'staff');
  insert into public.tables (restaurant_id, number, qr_slug) values
    (ra, 1, 'oftest01a'), (ra, 2, 'oftest01b'), (ra, 3, 'oftest01c'), (ra, 4, 'oftest01d'), (ra, 5, 'oftest01e'), (rb, 1, 'oftest02a');

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', g1, 'role', 'authenticated')::text, true);
  v1 := (public.join_table('oftest01a', 'Ada', null)->>'visit_id')::uuid;
  res := public.link_guest(v1, '+15550000101', 'Ada', null, true);
  assert res::jsonb = '{"has_reward": false}'::jsonb, 'no offer yet: ' || res;
  perform set_config('request.jwt.claims', json_build_object('sub', gb, 'role', 'authenticated')::text, true);
  vb := (public.join_table('oftest02a', 'Bo', null)->>'visit_id')::uuid;
  perform public.link_guest(vb, '+15550000102', 'Bo', null, true);
  execute 'reset role';
  select id into guest_a from public.guests where restaurant_id = ra;
  select id into guest_b from public.guests where restaurant_id = rb;

  -- Owner A creates a percent offer; expiry defaults to 30 days
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', boss, 'role', 'authenticated')::text, true);
  insert into public.offers (restaurant_id, guest_id, source_visit_id, kind, percent, label)
  values (ra, guest_a, v1, 'percent', 15, '15% off') returning id, expires_at into off, exp;
  assert exp between now() + interval '29 days 23 hours' and now() + interval '30 days 1 hour', 'expiry default';

  -- Not for restaurant B's guest
  begin
    insert into public.offers (restaurant_id, guest_id, kind, percent, label) values (rb, guest_b, 'percent', 10, 'x');
    assert false, 'cross-tenant insert must fail';
  exception when others then get stacked diagnostics err = message_text; assert err not like 'cross-tenant%', err; end;

  -- Checks
  begin
    insert into public.offers (restaurant_id, guest_id, kind, percent, label) values (ra, guest_a, 'percent', 0, 'x');
    assert false, 'percent 0';
  exception when check_violation then null; end;
  begin
    insert into public.offers (restaurant_id, guest_id, kind, percent, label) values (ra, guest_a, 'percent', 101, 'x');
    assert false, 'percent 101';
  exception when check_violation then null; end;
  begin
    insert into public.offers (restaurant_id, guest_id, kind, amount_fils, min_spend_fils, label) values (ra, guest_a, 'min_spend', 5000, 5000, 'x');
    assert false, 'min spend must exceed discount';
  exception when check_violation then null; end;

  -- Staff and guests never see offers
  perform set_config('request.jwt.claims', json_build_object('sub', cook, 'role', 'authenticated')::text, true);
  select count(*) into n from public.offers;
  assert n = 0, 'staff reads no offers';
  begin
    insert into public.offers (restaurant_id, guest_id, kind, percent, label) values (ra, guest_a, 'percent', 10, 'x');
    assert false, 'staff insert must fail';
  exception when others then get stacked diagnostics err = message_text; assert err not like 'staff insert%', err; end;
  perform set_config('request.jwt.claims', json_build_object('sub', g1, 'role', 'authenticated')::text, true);
  select count(*) into n from public.offers;
  assert n = 0, 'guest reads no offers';

  -- Next visit: has_reward
  perform set_config('request.jwt.claims', json_build_object('sub', g2, 'role', 'authenticated')::text, true);
  v2 := (public.join_table('oftest01b', 'Ada', null)->>'visit_id')::uuid;
  res := public.link_guest(v2, '+15550000101', null, null, true);
  assert res::jsonb = '{"has_reward": true}'::jsonb, 'pending offer: ' || res;
  res := public.link_guest(v2, '+15550000101', null, null, true);
  assert res::jsonb = '{"has_reward": true}'::jsonb, 'rescan keeps answer: ' || res;

  -- Expired: no reward
  execute 'reset role';
  update public.offers set expires_at = now() - interval '1 minute' where id = off;
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', g3, 'role', 'authenticated')::text, true);
  v3 := (public.join_table('oftest01c', 'Ada', null)->>'visit_id')::uuid;
  res := public.link_guest(v3, '+15550000101', null, null, true);
  assert res::jsonb = '{"has_reward": false}'::jsonb, 'expired: ' || res;

  -- Used: no reward. Also the per-phone limit: this phone is at v1, v2, v3 today, so v4 is not linked.
  execute 'reset role';
  update public.offers set expires_at = now() + interval '1 day', used_at = now() where id = off;
  insert into public.offers (restaurant_id, guest_id, kind, percent, label) values (ra, guest_a, 'percent', 5, '5% off');
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', g4, 'role', 'authenticated')::text, true);
  v4 := (public.join_table('oftest01d', 'Ada', null)->>'visit_id')::uuid;
  res := public.link_guest(v4, '+15550000101', null, null, true);
  assert res::jsonb = '{"has_reward": false}'::jsonb, 'limited phone reveals nothing: ' || res;
  execute 'reset role';
  select count(*) into n from public.visit_guests where visit_id = v4 and guest_id is not null;
  assert n = 0, '4th visit in 24 h not linked';
  select visit_count into n from public.guests where id = guest_a;
  assert n = 3, 'visit count stays 3, got ' || n;
  -- Used offer alone gives no reward: mark the 5% used too, then a new phone-holder seat at v5 sees false
  update public.offers set used_at = now() where guest_id = guest_a;
  update public.visit_guests set joined_at = now() - interval '2 days' where visit_id in (v1, v2);
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', g5, 'role', 'authenticated')::text, true);
  v5 := (public.join_table('oftest01e', 'Ada', null)->>'visit_id')::uuid;
  res := public.link_guest(v5, '+15550000101', null, null, true);
  assert res::jsonb = '{"has_reward": false}'::jsonb, 'used: ' || res;
  execute 'reset role';
  select count(*) into n from public.visit_guests where visit_id = v5 and guest_id = guest_a;
  assert n = 1, 'linked again once older visits age out';

  -- Reply columns: owner sets handled_*, never the rating; staff can't
  insert into public.visit_feedback (visit_id, restaurant_id, user_id, rating) values (v1, ra, g1, 2) returning id into fb;
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', boss, 'role', 'authenticated')::text, true);
  update public.visit_feedback set handled_at = now(), handled_action = 'offer' where id = fb;
  get diagnostics n = row_count;
  assert n = 1, 'owner marks handled';
  begin
    update public.visit_feedback set rating = 5 where id = fb;
    assert false, 'owner must not change rating';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claims', json_build_object('sub', cook, 'role', 'authenticated')::text, true);
  update public.visit_feedback set handled_at = null where id = fb;
  get diagnostics n = row_count;
  assert n = 0, 'staff cannot mark handled';

  -- Owner deletes the guest: offers go, visits unlink
  perform set_config('request.jwt.claims', json_build_object('sub', boss, 'role', 'authenticated')::text, true);
  delete from public.guests where id = guest_a;
  execute 'reset role';
  select count(*) into n from public.offers where guest_id = guest_a;
  assert n = 0, 'offers cascade';
  select count(*) into n from public.visit_guests where guest_id = guest_a;
  assert n = 0, 'visits unlinked';

  raise exception 'ALL_TESTS_PASSED';
end $$;
