-- A guest can call the waiter again once staff said "On my way" and did not close the call.
-- The answered call is resolved and a new row opens, so the board chimes as for any new call.
-- The guest's phone counts 30 s; 20 s here leaves room for a phone clock that runs ahead.
-- Same signature as 20261125000001_review_fixes.sql, so the grants stay.
create or replace function private.open_request(p_kind text, p_method text default null, p_visit uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  g public.visit_guests := private.guest_in(p_visit);
  v public.visits;
begin
  if p_method is not null and p_method not in ('cash', 'card') then raise exception using message = 'INVALID_METHOD'; end if;
  select * into v from public.visits where id = g.visit_id;
  if p_kind = 'waiter' then
    update public.service_requests set resolved_at = now(), resolved_by = acknowledged_by
    where visit_id = v.id and kind = 'waiter' and resolved_at is null and acknowledged_at <= now() - interval '20 seconds';
  end if;
  insert into public.service_requests (restaurant_id, visit_id, guest_id, table_number, guest_name, guest_seq, kind, pay_method)
  values (v.restaurant_id, v.id, g.id, v.table_number, g.display_name, g.seq, p_kind, p_method)
  on conflict (visit_id, kind) where resolved_at is null
  do update set pay_method = coalesce(excluded.pay_method, public.service_requests.pay_method);
  if p_kind = 'bill' then
    update public.visits set bill_requested_at = coalesce(bill_requested_at, now()) where id = v.id;
  end if;
end $$;
