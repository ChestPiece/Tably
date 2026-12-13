-- Removing staff, deleting accounts, transfer and close (migration 20261212000003).
-- Always rolls back: success ends with error 'ALL_TESTS_PASSED'.
do $$
declare
  ra uuid; rb uuid; tb uuid; visit uuid; err text; who uuid;
  boss uuid := gen_random_uuid(); rival uuid := gen_random_uuid(); crew uuid := gen_random_uuid(); temp uuid := gen_random_uuid(); g uuid := gen_random_uuid();
begin
  insert into public.restaurants (slug, name) values ('delxa01', 'A') returning id into ra;
  insert into public.restaurants (slug, name) values ('delxb01', 'B') returning id into rb;
  insert into auth.users (instance_id, id, aud, role, is_anonymous, email, email_confirmed_at, created_at, updated_at) values
    ('00000000-0000-0000-0000-000000000000', boss, 'authenticated', 'authenticated', false, 'boss@delx.test', now(), now(), now()),
    ('00000000-0000-0000-0000-000000000000', rival, 'authenticated', 'authenticated', false, 'rival@delx.test', now(), now(), now()),
    ('00000000-0000-0000-0000-000000000000', crew, 'authenticated', 'authenticated', false, 'crew@delx.test', now(), now(), now()),
    ('00000000-0000-0000-0000-000000000000', temp, 'authenticated', 'authenticated', false, 'temp@delx.test', now(), now(), now()),
    ('00000000-0000-0000-0000-000000000000', g, 'authenticated', 'authenticated', true, null, null, now(), now());
  insert into public.staff_members (restaurant_id, user_id, role, display_name) values
    (ra, boss, 'owner', 'Boss'), (rb, rival, 'owner', 'Rival'), (ra, crew, 'staff', 'Crew'), (ra, temp, 'staff', 'Temp');
  insert into public.tables (restaurant_id, number, qr_slug) values (ra, 1, 'delxtable1') returning id into tb;
  insert into public.staff_pay (restaurant_id, user_id, hourly_rate_fils) values (ra, crew, 100), (ra, temp, 100);
  insert into public.shifts (restaurant_id, user_id, staff_name, started_at, rate_fils) values
    (ra, crew, 'Crew', now() - interval '1 hour', 100), (ra, temp, 'Temp', now() - interval '1 hour', 100);
  insert into public.guests (restaurant_id, phone) values (ra, '+923001234567');
  execute 'set local role authenticated';

  -- Staff, another owner and a guest cannot delete anyone or take the restaurant
  foreach who in array array[crew, rival, g] loop
    perform set_config('request.jwt.claims', json_build_object('sub', who, 'role', 'authenticated')::text, true);
    begin perform public.delete_staff_account(temp); assert false, 'must be refused';
    exception when others then get stacked diagnostics err = message_text; assert err = 'FORBIDDEN', 'got ' || err; end;
    delete from public.staff_members where user_id = temp;
    begin perform public.transfer_ownership(temp); assert who <> crew and who <> g, 'must be refused';
    exception when others then get stacked diagnostics err = message_text; assert err in ('FORBIDDEN', 'NOT_FOUND'), 'got ' || err; end;
  end loop;
  begin perform public.delete_my_account(); assert false, 'guests have no account to delete';
  exception when others then get stacked diagnostics err = message_text; assert err = 'AUTH_REQUIRED', 'got ' || err; end;
  execute 'reset role';
  assert exists (select 1 from public.staff_members where user_id = temp), 'temp untouched';

  -- Remove from team: the login stays, hours stay, pay rate goes
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', boss, 'role', 'authenticated')::text, true);
  delete from public.staff_members where restaurant_id = ra and user_id = temp;
  execute 'reset role';
  assert exists (select 1 from auth.users where id = temp), 'login stays';
  assert (select ended_at is not null from public.shifts where user_id = temp), 'open shift closed';
  assert not exists (select 1 from public.staff_pay where user_id = temp), 'rate gone';

  -- The only owner of an open restaurant cannot leave, from the app or from the dashboard
  execute 'set local role authenticated';
  begin perform public.delete_my_account(); assert false, 'last owner must stay';
  exception when others then get stacked diagnostics err = message_text; assert err = 'LAST_OWNER', 'got ' || err; end;
  execute 'reset role';
  begin delete from auth.users where id = boss; assert false, 'dashboard delete must fail';
  exception when others then get stacked diagnostics err = message_text; assert err = 'LAST_OWNER', 'got ' || err; end;

  -- Owner accounts are not deletable through the staff action; transfer swaps roles
  execute 'set local role authenticated';
  begin perform public.delete_staff_account(boss); assert false, 'not an owner';
  exception when others then get stacked diagnostics err = message_text; assert err = 'FORBIDDEN', 'got ' || err; end;
  perform public.transfer_ownership(crew);
  execute 'reset role';
  assert (select role = 'owner' from public.staff_members where user_id = crew) and (select role = 'staff' from public.staff_members where user_id = boss), 'roles swapped';

  -- The new owner deletes the old one's account: login gone, team row gone
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', crew, 'role', 'authenticated')::text, true);
  perform public.delete_staff_account(boss);
  execute 'reset role';
  assert not exists (select 1 from auth.users where id = boss) and not exists (select 1 from public.staff_members where user_id = boss), 'account gone';

  -- Close: refused with guests seated, then QR and ordering stop, and sales rows stay
  perform set_config('request.jwt.claims', json_build_object('sub', g, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  visit := (public.join_table('delxtable1', 'G', null)->>'visit_id')::uuid;
  perform set_config('request.jwt.claims', json_build_object('sub', crew, 'role', 'authenticated')::text, true);
  begin update public.restaurants set closed_at = now() where id = ra; assert false, 'guests are seated';
  exception when others then get stacked diagnostics err = message_text; assert err = 'VISITS_OPEN', 'got ' || err; end;
  execute 'reset role';
  update public.visits set closed_at = now() where id = visit;
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', rival, 'role', 'authenticated')::text, true);
  update public.restaurants set closed_at = now() where id = ra;
  assert (select closed_at is null from public.restaurants where id = ra), 'a rival cannot close it';
  perform set_config('request.jwt.claims', json_build_object('sub', crew, 'role', 'authenticated')::text, true);
  update public.restaurants set closed_at = now() where id = ra;
  assert public.table_info('delxtable1') is null, 'QR page is gone';
  perform set_config('request.jwt.claims', json_build_object('sub', g, 'role', 'authenticated')::text, true);
  begin perform public.join_table('delxtable1', 'G', null); assert false, 'closed';
  exception when others then get stacked diagnostics err = message_text; assert err = 'TABLE_NOT_FOUND', 'got ' || err; end;

  -- Reopen and close again, then the owner may leave. Phones go, history stays.
  perform set_config('request.jwt.claims', json_build_object('sub', crew, 'role', 'authenticated')::text, true);
  update public.restaurants set closed_at = null where id = ra;
  assert public.table_info('delxtable1') is not null, 'reopened';
  update public.restaurants set closed_at = now() where id = ra;
  perform public.delete_my_account();
  execute 'reset role';
  assert not exists (select 1 from auth.users where id = crew), 'owner account gone';
  assert not exists (select 1 from public.guests where restaurant_id = ra), 'guest phones gone';
  assert (select count(*) from public.visits where restaurant_id = ra) = 1 and (select count(*) from public.shifts where restaurant_id = ra) = 2, 'history stays';
  assert (select count(*) from private.deletion_log where restaurant_id = ra) >= 8, 'logged';

  -- Support can still remove a whole restaurant
  delete from public.restaurants where id in (ra, rb);
  raise exception 'ALL_TESTS_PASSED';
end $$;
