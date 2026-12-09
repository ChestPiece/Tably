-- Return loop phase 1 (spec 2026-12-09): rate while still seated, once the bill is asked for.
-- 1-2 stars on an open visit opens an 'unhappy' request so staff can fix it at the table;
-- re-rating 3+ resolves that guest's alert. A late rating (closed visit, 24 h path) never alerts.
-- Test: rate_at_bill.sql.

alter table public.service_requests drop constraint service_requests_kind_check;
alter table public.service_requests add constraint service_requests_kind_check check (kind in ('waiter', 'bill', 'unhappy'));
alter table public.service_requests add column rating smallint check (rating is null or rating between 1 and 5);

create or replace function public.leave_feedback(p_visit uuid, p_rating int, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v public.visits;
  g public.visit_guests;
begin
  if p_rating is null or p_rating not between 1 and 5 then raise exception using message = 'INVALID_RATING'; end if;
  select v2.* into v from public.visits v2 join public.visit_guests vg on vg.visit_id = v2.id
  where v2.id = p_visit and vg.user_id = auth.uid()
    and (v2.closed_at > now() - interval '24 hours' or (v2.closed_at is null and v2.bill_requested_at is not null));
  if v.id is null then raise exception using message = 'FORBIDDEN'; end if;
  insert into public.visit_feedback (visit_id, restaurant_id, user_id, rating, note)
  values (p_visit, v.restaurant_id, auth.uid(), p_rating, left(nullif(btrim(p_note), ''), 500))
  on conflict (visit_id, user_id) do update set rating = excluded.rating,
    note = case when p_note is null then public.visit_feedback.note else excluded.note end, created_at = now();

  if v.closed_at is not null then return; end if;
  select * into g from public.visit_guests where visit_id = v.id and user_id = auth.uid();
  if p_rating <= 2 then
    insert into public.service_requests (restaurant_id, visit_id, guest_id, table_number, guest_name, guest_seq, kind, rating)
    values (v.restaurant_id, v.id, g.id, v.table_number, g.display_name, g.seq, 'unhappy', p_rating)
    on conflict (visit_id, kind) where resolved_at is null
    do update set rating = excluded.rating;
  else
    update public.service_requests set resolved_at = now()
    where visit_id = v.id and kind = 'unhappy' and guest_id = g.id and resolved_at is null;
  end if;
end $$;
