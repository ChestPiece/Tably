-- Guests and link_guest (20261209000001_guests.sql).
-- Always rolls back: success ends with error 'ALL_TESTS_PASSED'; any failure raises the failing assert.
do $$
declare
  rid uuid; cat uuid; dish uuid;
  g1 uuid := gen_random_uuid();
  g2 uuid := gen_random_uuid();
  g3 uuid := gen_random_uuid();
  g4 uuid := gen_random_uuid();
  boss uuid := gen_random_uuid();
  cook uuid := gen_random_uuid();
  visit uuid; visit2 uuid; err text; res json; n int; o uuid;
begin
  insert into public.restaurants (slug, name, name_ar) values ('gtest01', 'G test', 'G') returning id into rid;
  insert into public.categories (restaurant_id, name) values (rid, 'G cat') returning id into cat;
  insert into public.menu_items (restaurant_id, category_id, name, price_fils) values (rid, cat, 'G dish', 1000) returning id into dish;
  insert into auth.users (instance_id, id, aud, role, is_anonymous, email, created_at, updated_at) values
    ('00000000-0000-0000-0000-000000000000', g1, 'authenticated', 'authenticated', true, null, now(), now()),
    ('00000000-0000-0000-0000-000000000000', g2, 'authenticated', 'authenticated', true, null, now(), now()),
    ('00000000-0000-0000-0000-000000000000', g3, 'authenticated', 'authenticated', true, null, now(), now()),
    ('00000000-0000-0000-0000-000000000000', g4, 'authenticated', 'authenticated', true, null, now(), now()),
    ('00000000-0000-0000-0000-000000000000', boss, 'authenticated', 'authenticated', false, 'boss@gtest.test', now(), now()),
    ('00000000-0000-0000-0000-000000000000', cook, 'authenticated', 'authenticated', false, 'cook@gtest.test', now(), now());
  insert into public.staff_members (restaurant_id, user_id, role) values (rid, boss, 'owner'), (rid, cook, 'staff');
  insert into public.tables (restaurant_id, number, qr_slug) values (rid, 1, 'gtest01t');

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', g1, 'role', 'authenticated')::text, true);
  visit := (public.join_table('gtest01t', 'Ada', null)->>'visit_id')::uuid;

  -- No consent: nothing stored
  begin
    perform public.link_guest(visit, '+15550000001', 'Ada', null, false);
    assert false, 'no consent must fail';
  exception when others then get stacked diagnostics err = message_text; assert err = 'CONSENT_REQUIRED', 'consent got ' || err; end;

  -- Bad phone
  begin
    perform public.link_guest(visit, '0501234567', 'Ada', null, true);
    assert false, 'bad phone must fail';
  exception when others then get stacked diagnostics err = message_text; assert err = 'INVALID_PHONE', 'phone got ' || err; end;

  -- An order before linking: anonymous
  o := (public.place_order(gen_random_uuid(), json_build_array(json_build_object('item_id', dish, 'option_id', null, 'quantity', 1, 'expected_price', 1000))::jsonb, null, visit)->>'order_id')::uuid;

  -- First link: new guest, reveals nothing else
  res := public.link_guest(visit, '+15550000001', 'Ada', null, true);
  assert res::jsonb = '{"has_reward": false}'::jsonb, 'first link reveals nothing: ' || res;

  -- Same phone again: same answer, no extra count or try
  res := public.link_guest(visit, '+15550000001', null, null, true);
  assert res::jsonb = '{"has_reward": false}'::jsonb, 'relink: ' || res;

  -- Order after linking carries the visit number; the earlier one was back-filled
  perform public.place_order(gen_random_uuid(), json_build_array(json_build_object('item_id', dish, 'option_id', null, 'quantity', 1, 'expected_price', 1000))::jsonb, null, visit);

  -- Second device, same phone, same visit
  perform set_config('request.jwt.claims', json_build_object('sub', g2, 'role', 'authenticated')::text, true);
  perform public.join_table('gtest01t', 'Ada2', null);
  res := public.link_guest(visit, '+15550000001', null, null, true);
  assert res::jsonb = '{"has_reward": false}'::jsonb, 'second device: ' || res;
  -- An order from an unlinked guest stays anonymous
  perform set_config('request.jwt.claims', json_build_object('sub', g4, 'role', 'authenticated')::text, true);
  perform public.join_table('gtest01t', 'Cy', null);
  perform public.place_order(gen_random_uuid(), json_build_array(json_build_object('item_id', dish, 'option_id', null, 'quantity', 1, 'expected_price', 1000))::jsonb, null, visit);

  -- Too many phones from one guest
  perform set_config('request.jwt.claims', json_build_object('sub', g1, 'role', 'authenticated')::text, true);
  perform public.link_guest(visit, '+15550000002', null, null, true);
  perform public.link_guest(visit, '+15550000003', null, null, true);
  begin
    perform public.link_guest(visit, '+15550000004', null, null, true);
    assert false, '4th phone must fail';
  exception when others then get stacked diagnostics err = message_text; assert err = 'TOO_MANY_TRIES', 'tries got ' || err; end;

  -- Guests can't read the table
  select count(*) into n from public.guests;
  assert n = 0, 'guest reads guests: ' || n;

  -- Staff can't read it; owner can
  perform set_config('request.jwt.claims', json_build_object('sub', cook, 'role', 'authenticated')::text, true);
  select count(*) into n from public.guests;
  assert n = 0, 'staff reads guests: ' || n;
  perform set_config('request.jwt.claims', json_build_object('sub', boss, 'role', 'authenticated')::text, true);
  select count(*) into n from public.guests;
  assert n = 3, 'owner sees 3 guests, got ' || n;

  execute 'reset role';
  select visit_count into n from public.guests where restaurant_id = rid and phone = '+15550000001';
  assert n = 1, 'two devices one visit counts once, got ' || n;
  select count(*) into n from public.orders where visit_id = visit and guest_visit_no = 1;
  assert n = 2, 'linked orders carry visit 1 (incl. back-fill), got ' || n;
  select count(*) into n from public.orders where visit_id = visit and guest_visit_no is null;
  assert n = 1, 'unlinked guest order stays null, got ' || n;
  select phone_tries into n from public.visit_guests where visit_id = visit and user_id = g2;
  assert n = 1, 'relink does not burn tries, got ' || n;

  -- Next visit with the same phone: returning, visit 2
  update public.visits set closed_at = now() where id = visit;
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', g3, 'role', 'authenticated')::text, true);
  visit2 := (public.join_table('gtest01t', null, null)->>'visit_id')::uuid;
  -- Same answer as a new number: the reply never tells a stranger the number is known.
  -- A typed name/email never overwrites the saved ones, and consent keeps its first date.
  execute 'reset role';
  update public.guests set consent_at = '2026-01-01' where restaurant_id = rid and phone = '+15550000001';
  execute 'set local role authenticated';
  res := public.link_guest(visit2, '+15550000001', 'Mallory', 'x@evil.test', true);
  assert res::jsonb = '{"has_reward": false}'::jsonb, 'returning reveals nothing: ' || res;
  execute 'reset role';
  assert (select name = 'Ada' and email is null and consent_at = '2026-01-01' from public.guests where restaurant_id = rid and phone = '+15550000001'),
    'existing guest name/email/consent untouched';
  select visit_count into n from public.guests where restaurant_id = rid and phone = '+15550000001';
  assert n = 2, 'second visit counts, got ' || n;
  select visit_no into n from public.visit_guests where visit_id = visit2 and user_id = g3;
  assert n = 2, 'visit_no 2, got ' || n;
  select count(*) into n from public.guests where restaurant_id = rid and name = 'Ada';
  assert n = 1, 'name kept when relinking without one';

  raise exception 'ALL_TESTS_PASSED';
end $$;
