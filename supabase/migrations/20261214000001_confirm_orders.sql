-- Confirm at table (spec docs/superpowers/specs/2026-12-13-order-trust-design.md, phase 1).
-- A photo of the table QR must not let someone order from home. When the owner turns on
-- restaurants.confirm_orders, the first order from each new phone waits on the board until a
-- waiter confirms the guest at the table. Later orders from that guest go straight through.
-- Unconfirmed orders never reach the kitchen and expire after 20 minutes.

alter table public.restaurants add column confirm_orders boolean not null default false;
alter table public.visit_guests
  add column confirmed_at timestamptz,
  add column blocked_at timestamptz;
alter table public.orders add column confirmed_at timestamptz;

-- Everything that exists today counts as confirmed.
update public.visit_guests set confirmed_at = joined_at;
update public.orders set confirmed_at = created_at;

create index orders_unconfirmed_idx on public.orders (restaurant_id) where confirmed_at is null and status <> 'cancelled';

-- Set on every new order, whatever function inserts it (place_order stays untouched).
create function private.order_confirm_gate() returns trigger
language plpgsql security definer set search_path = '' as $$
declare g public.visit_guests; needs boolean;
begin
  select * into g from public.visit_guests where id = new.guest_id;
  if g.blocked_at is not null then raise exception using message = 'GUEST_BLOCKED'; end if;
  select confirm_orders into needs from public.restaurants where id = new.restaurant_id;
  new.confirmed_at := case when not needs or g.confirmed_at is not null then now() end;
  return new;
end $$;
create trigger orders_confirm_gate before insert on public.orders
  for each row execute function private.order_confirm_gate();

-- An unconfirmed order cannot move through the kitchen, only be cancelled.
create function private.order_confirm_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.confirmed_at is null and new.status is distinct from old.status and new.status <> 'cancelled' then
    raise exception using message = 'NOT_CONFIRMED';
  end if;
  return new;
end $$;
create trigger orders_confirm_guard before update on public.orders
  for each row execute function private.order_confirm_guard();

create function public.confirm_guest(p_guest uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.visit_guests;
begin
  select * into g from public.visit_guests where id = p_guest for update;
  if not found then raise exception using message = 'NOT_FOUND'; end if;
  perform private.require_role(g.restaurant_id, array['staff']::public.staff_role[]);
  if g.blocked_at is not null then raise exception using message = 'GUEST_BLOCKED'; end if;
  update public.visit_guests set confirmed_at = coalesce(confirmed_at, now()) where id = g.id;
  update public.orders set confirmed_at = now()
  where guest_id = g.id and confirmed_at is null and status <> 'cancelled';
end $$;

-- Not at the table: cancel what they sent and refuse anything else from that phone.
create function public.reject_guest(p_guest uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.visit_guests;
begin
  select * into g from public.visit_guests where id = p_guest for update;
  if not found then raise exception using message = 'NOT_FOUND'; end if;
  perform private.require_role(g.restaurant_id, array['staff']::public.staff_role[]);
  if g.confirmed_at is not null then raise exception using message = 'ALREADY_CONFIRMED'; end if;
  update public.visit_guests set blocked_at = now() where id = g.id;
  update public.orders
  set status = 'cancelled', cancelled_at = now(),
      cancel_reason = left(coalesce(nullif(btrim(p_reason), ''), 'Not at the table'), 200)
  where guest_id = g.id and confirmed_at is null and status <> 'cancelled';
end $$;

revoke execute on function public.confirm_guest(uuid), public.reject_guest(uuid, text) from public, anon;
grant execute on function public.confirm_guest(uuid), public.reject_guest(uuid, text) to authenticated;
revoke execute on function private.order_confirm_gate(), private.order_confirm_guard() from public, anon, authenticated;

-- ponytail: one sweep a minute, so an order can live up to 21 minutes unconfirmed.
select cron.schedule('tably-expire-unconfirmed', '* * * * *', $$
  update public.orders
  set status = 'cancelled', cancelled_at = now(), cancel_reason = 'Not confirmed at the table'
  where confirmed_at is null and status <> 'cancelled' and created_at < now() - interval '20 minutes'
$$);
