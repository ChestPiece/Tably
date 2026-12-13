-- Phase A of the 2026-12-12 audit: deleting a table, a guest login or a staff login must not take
-- sales, orders or wages with it, and an owner must not be able to attach rows to another venue's dish.

-- 1. Costs and dishes stay inside their restaurant. One FK per child to menu_items (see 20261128000005).
alter table public.item_costs drop constraint item_costs_item_id_fkey;
alter table public.item_costs add constraint item_costs_item_restaurant_fkey
  foreign key (item_id, restaurant_id) references public.menu_items (id, restaurant_id) on delete cascade;
alter table public.categories add constraint categories_id_restaurant_key unique (id, restaurant_id);
alter table public.menu_items drop constraint menu_items_category_id_fkey;
alter table public.menu_items add constraint menu_items_category_restaurant_fkey
  foreign key (category_id, restaurant_id) references public.categories (id, restaurant_id) on delete restrict;

-- 2. Deleting a table keeps its visits (they already carry table_number), and is refused while guests sit there.
alter table public.visits alter column table_id drop not null;
alter table public.visits drop constraint visits_table_id_fkey;
alter table public.visits add constraint visits_table_id_fkey
  foreign key (table_id) references public.tables (id) on delete set null;

create function private.guard_table_delete() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- The restaurant is already gone when this runs as part of its own cascade.
  if exists (select 1 from public.visits where table_id = old.id and closed_at is null)
     and exists (select 1 from public.restaurants where id = old.restaurant_id) then
    raise exception using message = 'TABLE_IN_USE';
  end if;
  return old;
end $$;
create trigger tables_guard_delete before delete on public.tables
  for each row execute function private.guard_table_delete();

-- 3. Deleting a login keeps the orders and the shifts.
alter table public.visit_guests alter column user_id drop not null;
alter table public.visit_guests drop constraint visit_guests_user_id_fkey;
alter table public.visit_guests add constraint visit_guests_user_id_fkey
  foreign key (user_id) references auth.users (id) on delete set null;
create index visit_guests_guest_id on public.visit_guests (guest_id) where guest_id is not null;

alter table public.shifts add column staff_name text;
update public.shifts s set staff_name = m.display_name
from public.staff_members m where m.user_id = s.user_id and m.restaurant_id = s.restaurant_id;
alter table public.shifts alter column user_id drop not null;
alter table public.shifts drop constraint shifts_user_id_fkey;
alter table public.shifts add constraint shifts_user_id_fkey
  foreign key (user_id) references auth.users (id) on delete set null;

-- The name is kept from clock-in, so it survives however the login is removed.
create or replace function public.clock_in() returns void
language plpgsql security definer set search_path = '' as $$
declare
  m public.staff_members;
begin
  select * into m from public.staff_members where user_id = (select auth.uid()) order by created_at limit 1;
  if not found then raise exception using message = 'FORBIDDEN'; end if;
  update public.shifts set ended_at = least(now(), started_at + interval '14 hours')
  where restaurant_id = m.restaurant_id and user_id = m.user_id and ended_at is null;
  insert into public.shifts (restaurant_id, user_id, staff_name, rate_fils)
  values (m.restaurant_id, m.user_id, m.display_name,
          coalesce((select hourly_rate_fils from public.staff_pay where restaurant_id = m.restaurant_id and user_id = m.user_id), 0));
end $$;

-- 4. A payment needs a method: "null not in (...)" is null, so it slipped through.
create or replace function public.record_payment(p_visit uuid, p_method text) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.visits;
begin
  select * into v from public.visits where id = p_visit for update;
  perform private.require_role(v.restaurant_id, array['staff']::public.staff_role[]);
  if v.closed_at is not null then raise exception using message = 'VISIT_CLOSED'; end if;
  if v.paid_at is not null then raise exception using message = 'ALREADY_PAID'; end if;
  if p_method is null or p_method not in ('cash', 'card') then raise exception using message = 'INVALID_METHOD'; end if;
  if exists (select 1 from public.orders where visit_id = v.id and status in ('received', 'preparing', 'ready')) then
    raise exception using message = 'OPEN_TICKETS';
  end if;
  update public.visits set paid_at = now(), payment_method = p_method,
    settled_total_fils = private.visit_total(v.id) - private.visit_discounts(v.id) where id = v.id;
  update public.service_requests set resolved_at = now(), resolved_by = auth.uid()
  where visit_id = v.id and kind = 'bill' and resolved_at is null;
end $$;

-- 5. Percent of a large bill overflowed integer maths.
create or replace function private.offer_cap(o public.offers, p_total integer) returns integer
language sql stable security definer set search_path = '' as $$
  select greatest(0, least(p_total, case o.kind
    when 'percent' then (p_total::bigint * o.percent / 100)::integer
    when 'fixed' then o.amount_fils
    when 'min_spend' then case when p_total >= o.min_spend_fils then o.amount_fils else 0 end
    when 'free_item' then coalesce((select price_fils from public.menu_items where id = o.item_id), p_total)
  end));
$$;

-- 6. The old cap was PKR 10,000 a dish. Same ceiling as hourly rates now.
alter table public.menu_items drop constraint menu_items_price_fils_check,
  add constraint menu_items_price_fils_check check (price_fils between 0 and 10000000);
alter table public.item_options drop constraint item_options_price_fils_check,
  add constraint item_options_price_fils_check check (price_fils between 0 and 10000000);
alter table public.item_addons drop constraint item_addons_price_fils_check,
  add constraint item_addons_price_fils_check check (price_fils between 0 and 10000000);
alter table public.item_costs drop constraint item_costs_cost_fils_check,
  add constraint item_costs_cost_fils_check check (cost_fils between 0 and 10000000);

-- 7. Default grants nobody uses. RLS already blocked rows; TRUNCATE ignores RLS.
revoke all on public.item_costs, public.line_costs, public.shifts, public.staff_pay from anon;
revoke truncate, references, trigger on public.item_costs, public.line_costs, public.shifts, public.staff_pay from authenticated;
revoke insert, update, delete on public.line_costs from authenticated;
revoke insert, delete on public.shifts from authenticated;
