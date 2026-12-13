-- create_restaurant for a new owner (20261121000001_self_serve.sql, latest body in 20261212000002).
-- Always rolls back: success ends with error 'ALL_TESTS_PASSED'.
-- This file used to hold a copy of the migration by mistake, so nothing was tested.
do $$
declare
  u uuid := gen_random_uuid(); fresh uuid := gen_random_uuid(); g uuid := gen_random_uuid();
  rid uuid; err text; who uuid;
begin
  insert into auth.users (instance_id, id, aud, role, is_anonymous, email, email_confirmed_at, created_at, updated_at) values
    ('00000000-0000-0000-0000-000000000000', u, 'authenticated', 'authenticated', false, 'u@self.test', now(), now(), now()),
    ('00000000-0000-0000-0000-000000000000', fresh, 'authenticated', 'authenticated', false, 'fresh@self.test', null, now(), now()),
    ('00000000-0000-0000-0000-000000000000', g, 'authenticated', 'authenticated', true, null, null, now(), now());
  execute 'set local role authenticated';

  -- A guest and an unconfirmed email cannot open a restaurant
  foreach who in array array[g, fresh] loop
    perform set_config('request.jwt.claims', json_build_object('sub', who, 'role', 'authenticated')::text, true);
    begin perform public.create_restaurant('X', 'PKR', 'Asia/Karachi', null, 1); assert false, 'must be refused';
    exception when others then get stacked diagnostics err = message_text; assert err = 'AUTH_REQUIRED', 'got ' || err; end;
  end loop;

  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  begin perform public.create_restaurant('X', 'rupees', 'Asia/Karachi', null, 1); assert false, 'bad currency';
  exception when others then get stacked diagnostics err = message_text; assert err = 'INVALID_INPUT', 'got ' || err; end;
  begin perform public.create_restaurant('X', 'PKR', 'Mars/Base', null, 1); assert false, 'bad time zone';
  exception when others then get stacked diagnostics err = message_text; assert err = 'INVALID_INPUT', 'got ' || err; end;

  rid := public.create_restaurant('  Karachi Grill  ', 'PKR', 'Asia/Karachi', null, 3);
  assert (select name = 'Karachi Grill' and currency = 'PKR' and timezone = 'Asia/Karachi' and closed_at is null from public.restaurants where id = rid), 'restaurant saved';
  assert (select count(*) = 3 and count(distinct qr_slug) = 3 from public.tables where restaurant_id = rid), 'three tables with their own links';
  assert (select role = 'owner' from public.staff_members where restaurant_id = rid and user_id = u), 'owner set';
  begin perform public.create_restaurant('Second', 'PKR', 'Asia/Karachi', null, 1); assert false, 'one per account';
  exception when others then get stacked diagnostics err = message_text; assert err = 'ALREADY_OWNER', 'got ' || err; end;

  raise exception 'ALL_TESTS_PASSED';
end $$;
