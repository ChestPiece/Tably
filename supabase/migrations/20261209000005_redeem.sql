-- Return loop phase 2: staff redeem rewards at the bill, the server caps every discount, and the
-- settled total is net. Staff see rewards through open_rewards (name + last 4 phone digits only, so
-- they can confirm the person). The owner's "Needs a reply" queue is reply_queue. Test: redeem.sql.

-- Most an offer can take off a bill of p_total (minor units).
create function private.offer_cap(o public.offers, p_total integer) returns integer
language sql stable security definer set search_path = '' as $$
  select greatest(0, least(p_total, case o.kind
    when 'percent' then p_total * o.percent / 100
    when 'fixed' then o.amount_fils
    when 'min_spend' then case when p_total >= o.min_spend_fils then o.amount_fils else 0 end
    when 'free_item' then coalesce((select price_fils from public.menu_items where id = o.item_id), p_total)
  end));
$$;

create function private.visit_discounts(p_visit uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(discount_fils), 0)::integer from public.offers where used_visit_id = p_visit;
$$;
revoke execute on function private.offer_cap(public.offers, integer), private.visit_discounts(uuid) from public, anon, authenticated;

create function public.redeem_offer(p_offer uuid, p_visit uuid, p_discount_fils integer default null) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v public.visits;
  o public.offers;
  total integer;
  given integer;
begin
  select * into v from public.visits where id = p_visit for update;
  perform private.require_role(v.restaurant_id, array['staff']::public.staff_role[]);
  if v.closed_at is not null then raise exception using message = 'VISIT_CLOSED'; end if;
  if v.paid_at is not null then raise exception using message = 'ALREADY_PAID'; end if;
  select * into o from public.offers where id = p_offer and restaurant_id = v.restaurant_id for update;
  if o.id is null then raise exception using message = 'NOT_FOUND'; end if;
  if o.used_at is not null then raise exception using message = 'ALREADY_USED'; end if;
  if o.expires_at <= now() then raise exception using message = 'EXPIRED'; end if;
  if not exists (select 1 from public.visit_guests where visit_id = v.id and guest_id = o.guest_id) then
    raise exception using message = 'NOT_AT_VISIT';
  end if;
  if p_discount_fils is not null and p_discount_fils < 1 then raise exception using message = 'INVALID_DISCOUNT'; end if;

  total := private.visit_total(v.id);
  given := least(coalesce(p_discount_fils, private.offer_cap(o, total)), private.offer_cap(o, total),
                 total - private.visit_discounts(v.id));
  if given < 1 then raise exception using message = 'NO_DISCOUNT'; end if;
  update public.offers set used_at = now(), used_visit_id = v.id, discount_fils = given where id = o.id;
  return given;
end $$;

-- Body from 20261117000002_staff_role_permissions.sql; the settled total is now net of used rewards.
create or replace function public.record_payment(p_visit uuid, p_method text) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.visits;
begin
  select * into v from public.visits where id = p_visit for update;
  perform private.require_role(v.restaurant_id, array['staff']::public.staff_role[]);
  if v.closed_at is not null then raise exception using message = 'VISIT_CLOSED'; end if;
  if v.paid_at is not null then raise exception using message = 'ALREADY_PAID'; end if;
  if p_method not in ('cash', 'card') then raise exception using message = 'INVALID_METHOD'; end if;
  if exists (select 1 from public.orders where visit_id = v.id and status in ('received', 'preparing', 'ready')) then
    raise exception using message = 'OPEN_TICKETS';
  end if;
  update public.visits set paid_at = now(), payment_method = p_method,
    settled_total_fils = private.visit_total(v.id) - private.visit_discounts(v.id) where id = v.id;
  update public.service_requests set resolved_at = now(), resolved_by = auth.uid()
  where visit_id = v.id and kind = 'bill' and resolved_at is null;
end $$;

-- Staff: rewards for guests seated at open visits (pending and unexpired), plus ones already used there.
create function public.open_rewards() returns table (
  offer_id uuid, visit_id uuid, guest_name text, phone_last4 text, label text, kind text,
  item_id uuid, used boolean, discount_fils integer
) language plpgsql stable security definer set search_path = '' as $$
declare rid uuid;
begin
  select restaurant_id into rid from public.staff_members where user_id = auth.uid() limit 1;
  if rid is null then raise exception using message = 'FORBIDDEN'; end if;
  return query
  select distinct on (o.id, vg.visit_id) o.id, vg.visit_id, g.name, right(g.phone, 4), o.label, o.kind,
    o.item_id, o.used_at is not null, o.discount_fils
  from public.visits v
  join public.visit_guests vg on vg.visit_id = v.id
  join public.guests g on g.id = vg.guest_id
  join public.offers o on o.guest_id = g.id
  where v.restaurant_id = rid and v.closed_at is null
    and ((o.used_at is null and o.expires_at > now()) or o.used_visit_id = v.id);
end $$;

-- Owner: rated visits of known guests not yet answered, worst first (last 30 days).
create function public.reply_queue() returns table (
  feedback_id uuid, visit_id uuid, guest_id uuid, guest_name text, phone text, visit_count integer,
  rating integer, note text, table_number integer, created_at timestamptz
) language plpgsql stable security definer set search_path = '' as $$
declare rid uuid;
begin
  select restaurant_id into rid from public.staff_members where user_id = auth.uid() and role = 'owner' limit 1;
  if rid is null then raise exception using message = 'FORBIDDEN'; end if;
  return query
  select f.id, f.visit_id, g.id, g.name, g.phone, g.visit_count, f.rating::integer, f.note, v.table_number, f.created_at
  from public.visit_feedback f
  join public.visit_guests vg on vg.visit_id = f.visit_id and vg.user_id = f.user_id
  join public.guests g on g.id = vg.guest_id
  join public.visits v on v.id = f.visit_id
  where f.restaurant_id = rid and f.handled_at is null and f.created_at > now() - interval '30 days'
  order by f.rating, f.created_at desc
  limit 50;
end $$;

revoke execute on function public.redeem_offer(uuid, uuid, integer), public.open_rewards(), public.reply_queue() from public, anon;
grant execute on function public.redeem_offer(uuid, uuid, integer), public.open_rewards(), public.reply_queue() to authenticated;
