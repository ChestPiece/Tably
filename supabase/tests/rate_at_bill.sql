-- Rate at bill time + unhappy alert (20261209000002_rate_at_bill.sql).
-- Always rolls back: success ends with error 'ALL_TESTS_PASSED'; any failure raises the failing assert.
do $$
declare
  rid uuid;
  g1 uuid := gen_random_uuid();
  g2 uuid := gen_random_uuid();
  cook uuid := gen_random_uuid();
  visit uuid; err text; n int; r int;
begin
  insert into public.restaurants (slug, name, name_ar) values ('rbtest01', 'RB test', 'RB') returning id into rid;
  insert into auth.users (instance_id, id, aud, role, is_anonymous, email, created_at, updated_at) values
    ('00000000-0000-0000-0000-000000000000', g1, 'authenticated', 'authenticated', true, null, now(), now()),
    ('00000000-0000-0000-0000-000000000000', g2, 'authenticated', 'authenticated', true, null, now(), now()),
    ('00000000-0000-0000-0000-000000000000', cook, 'authenticated', 'authenticated', false, 'cook@rbtest.test', now(), now());
  insert into public.staff_members (restaurant_id, user_id, role) values (rid, cook, 'staff');
  insert into public.tables (restaurant_id, number, qr_slug) values (rid, 1, 'rbtest01t');

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', g1, 'role', 'authenticated')::text, true);
  visit := (public.join_table('rbtest01t', 'Ada', null)->>'visit_id')::uuid;

  -- Open visit, no bill asked: not yet
  begin
    perform public.leave_feedback(visit, 5, null);
    assert false, 'open visit without bill must fail';
  exception when others then get stacked diagnostics err = message_text; assert err = 'FORBIDDEN', 'no bill got ' || err; end;

  perform public.request_bill(null, visit);

  -- Good rating at the table: saved, no alert
  perform public.leave_feedback(visit, 4, null);
  execute 'reset role';
  select count(*) into n from public.visit_feedback where visit_id = visit and user_id = g1;
  assert n = 1, 'rating saved at bill time';
  select count(*) into n from public.service_requests where visit_id = visit and kind = 'unhappy';
  assert n = 0, 'no alert for 4 stars';

  -- Bad rating: one open alert with the rating
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', g1, 'role', 'authenticated')::text, true);
  perform public.leave_feedback(visit, 1, 'cold');
  perform public.leave_feedback(visit, 2, null);
  execute 'reset role';
  select count(*), max(rating) into n, r from public.service_requests where visit_id = visit and kind = 'unhappy' and resolved_at is null;
  assert n = 1 and r = 2, 're-rate keeps one alert, now 2 stars: ' || n || '/' || r;
  assert (select table_number = 1 and guest_name = 'Ada' from public.service_requests where visit_id = visit and kind = 'unhappy'), 'alert names table and guest';

  -- Staff see it
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', cook, 'role', 'authenticated')::text, true);
  select count(*) into n from public.service_requests where visit_id = visit and kind = 'unhappy';
  assert n = 1, 'staff sees the alert';

  -- Changed their mind: alert resolved
  perform set_config('request.jwt.claims', json_build_object('sub', g1, 'role', 'authenticated')::text, true);
  perform public.leave_feedback(visit, 5, null);
  execute 'reset role';
  select count(*) into n from public.service_requests where visit_id = visit and kind = 'unhappy' and resolved_at is null;
  assert n = 0, 'good re-rate resolves the alert';

  -- Another guest with no phone: alert still fires
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', g2, 'role', 'authenticated')::text, true);
  perform public.join_table('rbtest01t', null, null);
  perform public.leave_feedback(visit, 1, null);
  execute 'reset role';
  select count(*) into n from public.service_requests where visit_id = visit and kind = 'unhappy' and resolved_at is null;
  assert n = 1, 'anonymous guest alert fires';

  -- Two unhappy guests: the alert names the latest, and one changing their mind doesn't hide the other.
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', g1, 'role', 'authenticated')::text, true);
  perform public.leave_feedback(visit, 2, null);
  execute 'reset role';
  select count(*) into n from public.service_requests where visit_id = visit and kind = 'unhappy' and resolved_at is null;
  assert n = 1, 'still one chip for two unhappy guests';
  assert (select guest_name = 'Ada' and rating = 2 from public.service_requests where visit_id = visit and kind = 'unhappy' and resolved_at is null), 'chip names the latest rater';
  execute 'set local role authenticated';
  perform public.leave_feedback(visit, 5, null);
  execute 'reset role';
  select count(*) into n from public.service_requests where visit_id = visit and kind = 'unhappy' and resolved_at is null;
  assert n = 1, 'other guest still unhappy: alert stays';

  -- A worse rating after "On my way" re-opens the alert for staff
  update public.service_requests set acknowledged_at = now(), ack_name = 'Sara' where visit_id = visit and kind = 'unhappy' and resolved_at is null;
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', g2, 'role', 'authenticated')::text, true);
  perform public.leave_feedback(visit, 1, null);
  execute 'reset role';
  assert (select acknowledged_at is null and rating = 1 from public.service_requests where visit_id = visit and kind = 'unhappy' and resolved_at is null), 'worse rating clears the ack';

  -- Closed visit: rating works, no new alert
  update public.service_requests set resolved_at = now() where visit_id = visit;
  update public.visits set closed_at = now() where id = visit;
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', g1, 'role', 'authenticated')::text, true);
  perform public.leave_feedback(visit, 1, null);
  execute 'reset role';
  select count(*) into n from public.service_requests where visit_id = visit and kind = 'unhappy' and resolved_at is null;
  assert n = 0, 'closed visit makes no alert';

  raise exception 'ALL_TESTS_PASSED';
end $$;
