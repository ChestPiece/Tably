-- Creating, renewing and expiring invites (migration 20261212000002).
-- Always rolls back: success ends with error 'ALL_TESTS_PASSED'.
do $$
declare
  ra uuid; rb uuid; boss uuid := gen_random_uuid(); rival uuid := gen_random_uuid(); crew uuid := gen_random_uuid(); newbie uuid := gen_random_uuid();
  tok uuid; tok2 uuid; err text; who text;
begin
  insert into public.restaurants (slug, name) values ('invxa01', 'A') returning id into ra;
  insert into public.restaurants (slug, name) values ('invxb01', 'B') returning id into rb;
  insert into auth.users (instance_id, id, aud, role, is_anonymous, email, email_confirmed_at, created_at, updated_at) values
    ('00000000-0000-0000-0000-000000000000', boss, 'authenticated', 'authenticated', false, 'boss@invx.test', now(), now(), now()),
    ('00000000-0000-0000-0000-000000000000', rival, 'authenticated', 'authenticated', false, 'rival@invx.test', now(), now(), now()),
    ('00000000-0000-0000-0000-000000000000', crew, 'authenticated', 'authenticated', false, 'crew@invx.test', now(), now(), now()),
    ('00000000-0000-0000-0000-000000000000', newbie, 'authenticated', 'authenticated', false, 'newbie@invx.test', now(), now(), now());
  insert into public.staff_members (restaurant_id, user_id, role) values (ra, boss, 'owner'), (rb, rival, 'owner'), (ra, crew, 'staff');
  execute 'set local role authenticated';

  -- Staff cannot invite
  perform set_config('request.jwt.claims', json_build_object('sub', crew, 'role', 'authenticated', 'email', 'crew@invx.test')::text, true);
  begin perform public.create_invite('x@invx.test'); assert false, 'staff must not invite';
  exception when others then get stacked diagnostics err = message_text; assert err = 'FORBIDDEN', 'got ' || err; end;

  -- Refusals the owner can act on
  perform set_config('request.jwt.claims', json_build_object('sub', boss, 'role', 'authenticated', 'email', 'boss@invx.test')::text, true);
  foreach who in array array['nope|INVALID_EMAIL', 'crew@invx.test|ALREADY_ON_TEAM', 'rival@invx.test|ON_OTHER_TEAM'] loop
    begin perform public.create_invite(split_part(who, '|', 1)); assert false, who || ' must fail';
    exception when others then get stacked diagnostics err = message_text; assert err = split_part(who, '|', 2), who || ' got ' || err; end;
  end loop;

  -- Create, double tap, failed send can be retried at once, good send keeps the same link
  tok := (public.create_invite(' Newbie@INVX.test ')->>'token')::uuid;
  assert (select send_error = 'pending' from public.staff_invites where token = tok), 'pending until the send is known';
  begin perform public.create_invite('newbie@invx.test'); assert false, 'double tap must not send twice';
  exception when others then get stacked diagnostics err = message_text; assert err = 'INVITE_TOO_SOON', 'got ' || err; end;
  perform public.finish_invite(tok, 'over_email_send_rate_limit');
  assert (select sent_at is null and send_error = 'over_email_send_rate_limit' from public.staff_invites where token = tok), 'failure is kept';
  tok2 := (public.create_invite('newbie@invx.test')->>'token')::uuid;
  assert tok2 = tok, 'resend keeps the link';
  perform public.finish_invite(tok, null);
  assert (select sent_at is not null and send_error is null and expires_at > now() + interval '6 days' from public.staff_invites where token = tok), 'sent';

  -- Another owner cannot touch it
  perform set_config('request.jwt.claims', json_build_object('sub', rival, 'role', 'authenticated')::text, true);
  perform public.finish_invite(tok, 'evil');
  execute 'reset role';
  assert (select send_error is null from public.staff_invites where token = tok), 'foreign finish is ignored';

  -- Expired: no way in, and the person is free to open their own restaurant
  update public.staff_invites set expires_at = now() - interval '1 minute', sent_at = now() - interval '8 days' where token = tok;
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', newbie, 'role', 'authenticated', 'email', 'newbie@invx.test')::text, true);
  assert (public.invite_info(tok)->>'expired')::boolean, 'info says expired';
  assert public.accept_invite(tok, 'N')->>'status' = 'expired', 'expired invite refused';
  assert public.accept_invites() = 0 and public.my_invite() is null, 'login fallback skips expired';
  begin
    perform public.create_restaurant('Mine', 'PKR', 'Asia/Karachi', null, 1);
    raise exception 'undo';
  exception when others then get stacked diagnostics err = message_text; assert err = 'undo', 'expired invite blocked setup: ' || err; end;

  -- Renewing an expired invite makes a new link; the old one stays dead
  perform set_config('request.jwt.claims', json_build_object('sub', boss, 'role', 'authenticated')::text, true);
  tok2 := (public.create_invite('newbie@invx.test')->>'token')::uuid;
  assert tok2 <> tok and public.invite_info(tok) is null, 'old link dead';
  perform set_config('request.jwt.claims', json_build_object('sub', newbie, 'role', 'authenticated', 'email', 'newbie@invx.test')::text, true);
  assert public.accept_invite(tok2, 'N')->>'status' = 'joined', 'renewed invite works';

  -- Daily cap
  execute 'reset role';
  insert into private.invite_sends (restaurant_id) select ra from generate_series(1, 30);
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', boss, 'role', 'authenticated')::text, true);
  begin perform public.create_invite('more@invx.test'); assert false, 'cap must hold';
  exception when others then get stacked diagnostics err = message_text; assert err = 'TOO_MANY_INVITES', 'got ' || err; end;

  raise exception 'ALL_TESTS_PASSED';
end $$;
