-- History survives deletes, and costs stay inside their restaurant (migration 20261212000001).
-- Always rolls back: success ends with error 'ALL_TESTS_PASSED'.
do $$
declare
  ra uuid; rb uuid; boss uuid := gen_random_uuid(); rival uuid := gen_random_uuid(); crew uuid := gen_random_uuid(); g uuid := gen_random_uuid();
  ca uuid; cb uuid; dish uuid; tb uuid; visit uuid; o uuid; gu uuid; before int; err text;
begin
  insert into public.restaurants (slug, name) values ('dsfa01', 'A') returning id into ra;
  insert into public.restaurants (slug, name) values ('dsfb01', 'B') returning id into rb;
  insert into auth.users (instance_id, id, aud, role, is_anonymous, email, email_confirmed_at, created_at, updated_at) values
    ('00000000-0000-0000-0000-000000000000', boss, 'authenticated', 'authenticated', false, 'boss@dsf.test', now(), now(), now()),
    ('00000000-0000-0000-0000-000000000000', rival, 'authenticated', 'authenticated', false, 'rival@dsf.test', now(), now(), now()),
    ('00000000-0000-0000-0000-000000000000', crew, 'authenticated', 'authenticated', false, 'crew@dsf.test', now(), now(), now()),
    ('00000000-0000-0000-0000-000000000000', g, 'authenticated', 'authenticated', true, null, null, now(), now());
  insert into public.staff_members (restaurant_id, user_id, role, display_name) values
    (ra, boss, 'owner', 'Boss'), (rb, rival, 'owner', 'Rival'), (ra, crew, 'staff', 'Crew');
  insert into public.categories (restaurant_id, name) values (ra, 'A') returning id into ca;
  insert into public.categories (restaurant_id, name) values (rb, 'B') returning id into cb;
  insert into public.menu_items (restaurant_id, category_id, name, price_fils) values (ra, ca, 'Feast', 5000000) returning id into dish;
  insert into public.tables (restaurant_id, number, qr_slug) values (ra, 1, 'dsftable01') returning id into tb;
  execute 'set local role authenticated';

  -- A rival owner cannot put a cost on this dish, or file its own dish under this menu
  perform set_config('request.jwt.claims', json_build_object('sub', rival, 'role', 'authenticated')::text, true);
  begin
    insert into public.item_costs (restaurant_id, item_id, cost_fils) values (rb, dish, 1);
    assert false, 'foreign cost must fail';
  exception when foreign_key_violation then null; end;
  begin
    insert into public.menu_items (restaurant_id, category_id, name, price_fils) values (rb, ca, 'Evil', 1);
    assert false, 'foreign category must fail';
  exception when foreign_key_violation then null; end;

  perform set_config('request.jwt.claims', json_build_object('sub', boss, 'role', 'authenticated')::text, true);
  insert into public.item_costs (restaurant_id, item_id, cost_fils) values (ra, dish, 2000000);
  insert into public.staff_pay (restaurant_id, user_id, hourly_rate_fils) values (ra, crew, 3600);

  perform set_config('request.jwt.claims', json_build_object('sub', g, 'role', 'authenticated')::text, true);
  visit := (public.join_table('dsftable01', 'Guest', null)->>'visit_id')::uuid;
  o := (public.place_order(gen_random_uuid(), json_build_array(json_build_object('item_id', dish, 'quantity', 1, 'expected_price', 5000000))::jsonb, null, visit)->>'order_id')::uuid;

  -- Guests seated: the table cannot go
  perform set_config('request.jwt.claims', json_build_object('sub', boss, 'role', 'authenticated')::text, true);
  begin
    delete from public.tables where id = tb;
    assert false, 'table in use must not be deleted';
  exception when others then get stacked diagnostics err = message_text; assert err = 'TABLE_IN_USE', 'got ' || err; end;

  perform set_config('request.jwt.claims', json_build_object('sub', crew, 'role', 'authenticated')::text, true);
  perform public.clock_in();
  perform public.advance_order(o, 'received');
  perform public.advance_order(o, 'preparing');
  perform public.advance_order(o, 'ready');
  begin
    perform public.settle_bill(visit, null);
    assert false, 'payment without a method must fail';
  exception when others then get stacked diagnostics err = message_text; assert err = 'INVALID_METHOD', 'got ' || err; end;
  perform public.settle_bill(visit, 'cash');

  -- Table deleted after the visit: sales unchanged, number kept
  perform set_config('request.jwt.claims', json_build_object('sub', boss, 'role', 'authenticated')::text, true);
  before := (public.profit_report(now() - interval '1 hour', now() + interval '1 hour')->>'sales_fils')::int;
  assert before = 5000000, 'sales before';
  delete from public.tables where id = tb;
  assert not exists (select 1 from public.tables where id = tb), 'table is gone';
  assert (select table_id is null and table_number = 1 from public.visits where id = visit), 'visit survives with its number';
  assert (select count(*) from public.order_lines where order_id = o) = 1, 'lines survive';

  -- Guest and staff logins deleted: order, bill and shift survive
  execute 'reset role';
  update public.shifts set started_at = now() - interval '1 hour', ended_at = now() where user_id = crew;
  -- Team row first, as delete_staff_account does: a shift inserted in this same transaction has its FK re-checked on update.
  delete from public.staff_members where user_id = crew;
  delete from auth.users where id in (g, crew);
  assert (select count(*) from public.orders where id = o) = 1, 'order survives the guest login';
  assert (select staff_name = 'Crew' and user_id is null from public.shifts where restaurant_id = ra), 'shift survives with a name';
  execute 'set local role authenticated';
  assert (public.profit_report(now() - interval '2 hours', now() + interval '1 hour')->>'sales_fils')::int = before, 'sales unchanged';
  assert (public.profit_report(now() - interval '2 hours', now() + interval '1 hour')->>'wages_fils')::int = 3600, 'wages unchanged';
  assert (public.profit_report(now() - interval '2 hours', now() + interval '1 hour')->>'food_cost_fils')::int = 2000000, 'food cost unchanged';

  -- Percent of a very large bill
  execute 'reset role';
  assert private.offer_cap(json_populate_record(null::public.offers, '{"kind":"percent","percent":50}'), 100000000) = 50000000, 'percent cap does not overflow';

  -- Grants, one FK to menu_items per child, and a whole restaurant can still be removed by support
  assert not has_table_privilege('authenticated', 'public.shifts', 'truncate') and not has_table_privilege('anon', 'public.staff_pay', 'select'), 'grants trimmed';
  assert (select count(*) from pg_constraint where contype = 'f' and conrelid = 'public.item_costs'::regclass and confrelid = 'public.menu_items'::regclass) = 1, 'one FK for costs';
  raise exception 'ALL_TESTS_PASSED';
end $$;
