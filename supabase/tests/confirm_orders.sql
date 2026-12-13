-- Confirm at table: with confirm_orders on, a new phone's orders wait for a waiter.
-- Run after 20261214000001_confirm_orders.sql. Always rolls back: success ends with error 'ALL_TESTS_PASSED'.
do $$
declare
  g1 uuid := gen_random_uuid();
  g2 uuid := gen_random_uuid();
  owner_id uuid := gen_random_uuid();
  rid uuid; cat uuid; slug text; cola uuid; cola_reg uuid;
  visit uuid; guest1 uuid; guest2 uuid; o1 uuid; o2 uuid; o3 uuid; err text;
  line jsonb;
begin
  insert into auth.users (instance_id, id, aud, role, is_anonymous, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', g1, 'authenticated', 'authenticated', true, now(), now()),
         ('00000000-0000-0000-0000-000000000000', g2, 'authenticated', 'authenticated', true, now(), now()),
         ('00000000-0000-0000-0000-000000000000', owner_id, 'authenticated', 'authenticated', false, now(), now());
  insert into public.restaurants (slug, name, confirm_orders) values ('confirmtest01', 'Confirm test', true) returning id into rid;
  insert into public.staff_members (restaurant_id, user_id, role) values (rid, owner_id, 'owner');
  insert into public.tables (restaurant_id, number) values (rid, 6) returning qr_slug into slug;
  insert into public.categories (restaurant_id, name) values (rid, 'Drinks') returning id into cat;
  insert into public.menu_items (restaurant_id, category_id, name, price_fils) values (rid, cat, 'Cola', 700) returning id into cola;
  insert into public.item_options (item_id, restaurant_id, name, price_fils) values (cola, rid, 'Regular', 0) returning id into cola_reg;
  line := json_build_array(json_build_object('item_id', cola, 'option_id', cola_reg, 'quantity', 1, 'expected_price', 700))::jsonb;

  -- Guest 1 orders: the order waits
  perform set_config('request.jwt.claims', json_build_object('sub', g1, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  visit := (public.join_table(slug, 'Ali', null)->>'visit_id')::uuid;
  o1 := (public.place_order(gen_random_uuid(), line, null, visit)->>'order_id')::uuid;
  assert o1 is not null, 'order placed';
  assert (select confirmed_at is null from public.orders where id = o1), 'first order waits';

  -- Guest 2 (the photo at home) orders too
  perform set_config('request.jwt.claims', json_build_object('sub', g2, 'role', 'authenticated')::text, true);
  perform public.join_table(slug, 'Remote', null);
  o2 := (public.place_order(gen_random_uuid(), line, null, visit)->>'order_id')::uuid;

  -- Guests cannot confirm themselves
  begin perform public.confirm_guest((select guest_id from public.orders where id = o2)); assert false, 'guest must not confirm';
  exception when others then get stacked diagnostics err = message_text; assert err <> 'guest must not confirm', 'got ' || err; end;

  -- Staff: kitchen cannot start an unconfirmed order
  perform set_config('request.jwt.claims', json_build_object('sub', owner_id, 'role', 'authenticated')::text, true);
  select guest_id into guest1 from public.orders where id = o1;
  select guest_id into guest2 from public.orders where id = o2;
  begin perform public.advance_order(o1, 'received'); assert false, 'advance must fail';
  exception when others then get stacked diagnostics err = message_text; assert err = 'NOT_CONFIRMED', 'got ' || err; end;

  -- Waiter confirms Ali at the table, rejects the remote phone
  perform public.confirm_guest(guest1);
  assert (select confirmed_at is not null from public.orders where id = o1), 'order confirmed';
  perform public.advance_order(o1, 'received');
  perform public.reject_guest(guest2, null);
  assert (select status = 'cancelled' and cancel_reason = 'Not at the table' from public.orders where id = o2), 'remote order cancelled';
  begin perform public.reject_guest(guest1, null); assert false, 'confirmed guest cannot be rejected';
  exception when others then get stacked diagnostics err = message_text; assert err = 'ALREADY_CONFIRMED', 'got ' || err; end;

  -- Ali's next order skips the wait; the rejected phone is refused
  perform set_config('request.jwt.claims', json_build_object('sub', g1, 'role', 'authenticated')::text, true);
  o3 := (public.place_order(gen_random_uuid(), line, null, visit)->>'order_id')::uuid;
  assert (select confirmed_at is not null from public.orders where id = o3), 'confirmed guest orders straight through';
  perform set_config('request.jwt.claims', json_build_object('sub', g2, 'role', 'authenticated')::text, true);
  begin perform public.place_order(gen_random_uuid(), line, null, visit); assert false, 'blocked guest must fail';
  exception when others then get stacked diagnostics err = message_text; assert err = 'GUEST_BLOCKED', 'got ' || err; end;

  -- Setting off: orders go straight through
  execute 'reset role';
  update public.restaurants set confirm_orders = false where id = rid;
  update public.visit_guests set confirmed_at = null, blocked_at = null where id = guest2;
  execute 'set local role authenticated';
  o3 := (public.place_order(gen_random_uuid(), line, null, visit)->>'order_id')::uuid;
  assert (select confirmed_at is not null from public.orders where id = o3), 'off = auto confirm';

  raise exception 'ALL_TESTS_PASSED';
end $$;
