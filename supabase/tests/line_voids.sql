-- Line removal, returns, waste. Run after 20261214000002_line_voids.sql.
-- Always rolls back: success ends with error 'ALL_TESTS_PASSED'.
do $$
declare
  g1 uuid := gen_random_uuid();
  owner_id uuid := gen_random_uuid();
  rid uuid; cat uuid; slug text; burger uuid; burger_reg uuid; cola uuid; cola_reg uuid;
  visit uuid; o1 uuid; o2 uuid; l1 uuid; cola_line uuid; burger_line uuid; err text;
  lines jsonb;
begin
  insert into auth.users (instance_id, id, aud, role, is_anonymous, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', g1, 'authenticated', 'authenticated', true, now(), now()),
         ('00000000-0000-0000-0000-000000000000', owner_id, 'authenticated', 'authenticated', false, now(), now());
  insert into public.restaurants (slug, name) values ('voidtest01', 'Void test') returning id into rid;
  insert into public.staff_members (restaurant_id, user_id, role) values (rid, owner_id, 'owner');
  insert into public.tables (restaurant_id, number) values (rid, 6) returning qr_slug into slug;
  insert into public.categories (restaurant_id, name) values (rid, 'Food') returning id into cat;
  insert into public.menu_items (restaurant_id, category_id, name, price_fils) values (rid, cat, 'Burger', 2500) returning id into burger;
  insert into public.item_options (item_id, restaurant_id, name, price_fils) values (burger, rid, 'Regular', 0) returning id into burger_reg;
  insert into public.menu_items (restaurant_id, category_id, name, price_fils, returnable) values (rid, cat, 'Cola', 700, true) returning id into cola;
  insert into public.item_options (item_id, restaurant_id, name, price_fils) values (cola, rid, 'Regular', 0) returning id into cola_reg;
  insert into public.item_costs (restaurant_id, item_id, cost_fils) values (rid, burger, 1000), (rid, cola, 200);

  -- Guest orders 2 burgers and removes 1 while the order is received
  perform set_config('request.jwt.claims', json_build_object('sub', g1, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  visit := (public.join_table(slug, 'Ali', null)->>'visit_id')::uuid;
  lines := json_build_array(json_build_object('item_id', burger, 'option_id', burger_reg, 'quantity', 2, 'expected_price', 2500))::jsonb;
  o1 := (public.place_order(gen_random_uuid(), lines, null, visit)->>'order_id')::uuid;
  select id into l1 from public.order_lines where order_id = o1;
  perform public.remove_line(l1, 1, visit);
  assert (select total_fils = 2500 from public.orders where id = o1), 'guest removal lowers the bill';
  assert (select removed_qty = 1 and billed_qty = 1 from public.order_lines where id = l1), 'removed_qty set';

  -- Guest cannot call void_line
  begin perform public.void_line(l1, 1, 'waste', 'x'); assert false, 'guest must not void';
  exception when others then get stacked diagnostics err = message_text; assert err = 'FORBIDDEN', 'got ' || err; end;

  -- Second order: 3 colas + 2 burgers
  lines := json_build_array(
    json_build_object('item_id', cola, 'option_id', cola_reg, 'quantity', 3, 'expected_price', 700),
    json_build_object('item_id', burger, 'option_id', burger_reg, 'quantity', 2, 'expected_price', 2500))::jsonb;
  o2 := (public.place_order(gen_random_uuid(), lines, null, visit)->>'order_id')::uuid;
  select id into cola_line from public.order_lines where order_id = o2 and name = 'Cola';
  select id into burger_line from public.order_lines where order_id = o2 and name = 'Burger';

  -- Kitchen starts: guest is refused
  perform set_config('request.jwt.claims', json_build_object('sub', owner_id, 'role', 'authenticated')::text, true);
  perform public.advance_order(o1, 'received');
  perform set_config('request.jwt.claims', json_build_object('sub', g1, 'role', 'authenticated')::text, true);
  begin perform public.remove_line(l1, 1, visit); assert false, 'remove after preparing must fail';
  exception when others then get stacked diagnostics err = message_text; assert err = 'KITCHEN_STARTED', 'got ' || err; end;

  -- Staff return of a returnable cola: bill and cost drop
  perform set_config('request.jwt.claims', json_build_object('sub', owner_id, 'role', 'authenticated')::text, true);
  perform public.advance_order(o2, 'received');
  perform public.void_line(cola_line, 1, 'returned', 'Unopened');
  assert (select total_fils = 2 * 700 + 2 * 2500 from public.orders where id = o2), 'return lowers the bill';
  assert (select cost_fils = 400 from public.line_costs where line_id = cola_line), 'return lowers the cost';

  -- Non-returnable burger cannot be returned
  begin perform public.void_line(burger_line, 1, 'returned', 'Changed mind'); assert false, 'burger return must fail';
  exception when others then get stacked diagnostics err = message_text; assert err = 'NOT_RETURNABLE', 'got ' || err; end;

  -- Reason is required
  begin perform public.void_line(burger_line, 1, 'waste', ' '); assert false, 'blank reason must fail';
  exception when others then get stacked diagnostics err = message_text; assert err = 'REASON_REQUIRED', 'got ' || err; end;

  -- Waste: bill drops, cost kept, row logged
  perform public.void_line(burger_line, 1, 'waste', 'Dropped');
  assert (select total_fils = 2 * 700 + 2500 from public.orders where id = o2), 'waste lowers the bill';
  assert (select cost_fils = 2000 from public.line_costs where line_id = burger_line), 'waste keeps the cost';
  assert (select count(*) = 1 from public.line_voids where line_id = burger_line and kind = 'waste' and qty = 1
          and reason = 'Dropped' and by_user = owner_id), 'waste logged';
  assert (select (public.profit_report(now() - interval '1 day', now() + interval '1 day')->>'waste_fils')::int = 1000), 'waste cost on profit';

  -- More than the remaining quantity is refused
  begin perform public.void_line(cola_line, 3, 'returned', 'Unopened'); assert false, 'over qty must fail';
  exception when others then get stacked diagnostics err = message_text; assert err = 'INVALID_QTY', 'got ' || err; end;

  -- Never after payment
  execute 'reset role';
  update public.visits set paid_at = now() where id = visit;
  execute 'set local role authenticated';
  begin perform public.void_line(cola_line, 1, 'returned', 'Unopened'); assert false, 'void after payment must fail';
  exception when others then get stacked diagnostics err = message_text; assert err = 'SETTLED', 'got ' || err; end;

  raise exception 'ALL_TESTS_PASSED';
end $$;
