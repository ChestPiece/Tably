-- Return loop phase 1 review fixes (2026-12-09). Tests: guests.sql, rate_at_bill.sql.
-- 1. link_guest: a typed phone is self-claimed, so the reply never says whether the number is known
--    (no is_new), and an existing guest's name, email and consent date are never changed by a re-link.
-- 2. leave_feedback: the one open unhappy alert per visit names the latest unhappy rater; a worse rating
--    clears "On my way" so staff are alerted again; a good re-rate closes it only when no other guest
--    at the visit is still at 1-2 stars.

create or replace function public.link_guest(p_visit uuid, p_phone text, p_name text default null, p_email text default null, p_consent boolean default false)
returns json language plpgsql security definer set search_path = '' as $$
declare
  g public.visit_guests := private.guest_in(p_visit);
  gu public.guests;
  no integer;
begin
  if p_consent is not true then raise exception using message = 'CONSENT_REQUIRED'; end if;
  if p_phone is null or p_phone !~ '^\+[1-9][0-9]{7,14}$' then raise exception using message = 'INVALID_PHONE'; end if;
  select * into g from public.visit_guests where id = g.id for update;

  -- Same phone again (rescan): same answer, nothing counted.
  if g.guest_id is not null and exists (select 1 from public.guests where id = g.guest_id and phone = p_phone) then
    return json_build_object('has_reward', false);
  end if;

  if g.phone_tries >= 3 then raise exception using message = 'TOO_MANY_TRIES'; end if;
  update public.visit_guests set phone_tries = phone_tries + 1 where id = g.id;

  select * into gu from public.guests where restaurant_id = g.restaurant_id and phone = p_phone for update;
  if not found then
    if (select count(*) from public.guests where restaurant_id = g.restaurant_id and created_at > now() - interval '1 hour') >= 60 then
      raise exception using message = 'RATE_LIMITED';
    end if;
    insert into public.guests (restaurant_id, phone, name, email)
    values (g.restaurant_id, p_phone, left(nullif(btrim(p_name), ''), 40), left(nullif(btrim(p_email), ''), 200))
    on conflict (restaurant_id, phone) do nothing;
    select * into gu from public.guests where restaurant_id = g.restaurant_id and phone = p_phone for update;
  end if;
  -- An existing guest's row is never changed here: anyone can type a number, so name, email
  -- and consent date stay what the number's first owner saved.

  -- One count per visit, however many devices of this guest sit at the table.
  select vg.visit_no into no from public.visit_guests vg
  where vg.visit_id = g.visit_id and vg.guest_id = gu.id and vg.id <> g.id limit 1;
  if no is null then
    update public.guests set visit_count = visit_count + 1, last_visit_at = now()
    where id = gu.id returning visit_count into no;
  end if;

  update public.visit_guests set guest_id = gu.id, visit_no = no where id = g.id;
  update public.orders set guest_visit_no = no where guest_id = g.id;
  return json_build_object('has_reward', false);
end $$;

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
    do update set rating = excluded.rating, guest_id = excluded.guest_id,
      guest_name = excluded.guest_name, guest_seq = excluded.guest_seq,
      acknowledged_at = case when excluded.rating < public.service_requests.rating then null else public.service_requests.acknowledged_at end,
      ack_name = case when excluded.rating < public.service_requests.rating then null else public.service_requests.ack_name end;
  elsif not exists (select 1 from public.visit_feedback where visit_id = v.id and rating <= 2) then
    update public.service_requests set resolved_at = now()
    where visit_id = v.id and kind = 'unhappy' and resolved_at is null;
  end if;
end $$;
