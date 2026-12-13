-- Order trust phase 2: line removal, returns, waste (spec 2026-12-13-order-trust-design.md, "### 2.").
--   guest: remove_line while the order is received (KITCHEN_STARTED after).
--   staff: void_line 'returned' (needs menu_items.returnable, cost drops) or 'waste' (cost kept).
--   "Charge anyway" writes nothing. Never after payment (SETTLED).
-- Bills need no change: visit_total sums orders.total_fils, which a void lowers.

alter table public.menu_items add column returnable boolean not null default false;
alter table public.order_lines
  add column removed_qty integer not null default 0,
  add constraint order_lines_removed_qty check (removed_qty between 0 and quantity);
alter table public.order_lines add column billed_qty integer generated always as (quantity - removed_qty) stored;

create table public.line_voids (
  id uuid primary key default gen_random_uuid(),
  line_id uuid not null references public.order_lines on delete cascade,
  restaurant_id uuid not null references public.restaurants on delete cascade,
  qty integer not null check (qty between 1 and 20),
  kind text not null check (kind in ('guest_removed', 'returned', 'waste')),
  reason text check (char_length(reason) <= 200),
  cost_fils integer not null default 0, -- cost of the voided units; owner reads it only through profit_report
  by_user uuid references auth.users on delete set null,
  at timestamptz not null default now()
);
create index line_voids_line_idx on public.line_voids (line_id);
create index line_voids_restaurant_idx on public.line_voids (restaurant_id, at desc);
create index line_voids_by_user_idx on public.line_voids (by_user);
alter table public.line_voids enable row level security;
create policy "staff read" on public.line_voids for select to authenticated using (private.is_staff(restaurant_id));
revoke all on public.line_voids from anon, authenticated;
-- No cost_fils: staff never see costs.
grant select (id, line_id, restaurant_id, qty, kind, reason, by_user, at) on public.line_voids to authenticated;

-- Shared by both RPCs. Lowers the order total and, unless waste, the line cost pro rata.
create function private.apply_void(p_line public.order_lines, p_qty integer, p_kind text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  cost_qty integer;
  unit_cost integer := 0;
  lc public.line_costs;
begin
  if p_qty is null or p_qty < 1 or p_qty > p_line.billed_qty then raise exception using message = 'INVALID_QTY'; end if;
  if exists (select 1 from public.visits where id = p_line.visit_id and paid_at is not null) then
    raise exception using message = 'SETTLED';
  end if;
  select * into lc from public.line_costs where line_id = p_line.id for update;
  if found then
    cost_qty := p_line.quantity - coalesce((select sum(qty) from public.line_voids where line_id = p_line.id and kind <> 'waste'), 0);
    unit_cost := lc.cost_fils / greatest(cost_qty, 1);
    if p_kind <> 'waste' then
      update public.line_costs set cost_fils = cost_fils - unit_cost * p_qty where line_id = p_line.id;
    end if;
  end if;
  update public.order_lines set removed_qty = removed_qty + p_qty where id = p_line.id;
  update public.orders set total_fils = total_fils - p_line.unit_price_fils * p_qty where id = p_line.order_id;
  insert into public.line_voids (line_id, restaurant_id, qty, kind, reason, cost_fils, by_user)
  values (p_line.id, p_line.restaurant_id, p_qty, p_kind, p_reason, unit_cost * p_qty, auth.uid());
end $$;

create function public.remove_line(p_line uuid, p_qty integer, p_visit uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  g public.visit_guests := private.guest_in(p_visit);
  l public.order_lines;
  o public.orders;
begin
  select * into l from public.order_lines where id = p_line for update;
  select * into o from public.orders where id = l.order_id for update;
  if o.id is null or o.visit_id <> g.visit_id or o.guest_id is distinct from g.id then
    raise exception using message = 'NOT_FOUND';
  end if;
  if o.status <> 'received' then raise exception using message = 'KITCHEN_STARTED'; end if;
  perform private.apply_void(l, p_qty, 'guest_removed', null);
  -- Nothing left to cook: close the ticket.
  if not exists (select 1 from public.order_lines where order_id = o.id and billed_qty > 0) then
    update public.orders set status = 'cancelled', cancel_reason = 'Removed by guest', cancelled_at = now() where id = o.id;
  end if;
end $$;

create function public.void_line(p_line uuid, p_qty integer, p_kind text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  l public.order_lines;
  o public.orders;
  clean_reason text := left(nullif(btrim(coalesce(p_reason, '')), ''), 200);
begin
  select * into l from public.order_lines where id = p_line for update;
  perform private.require_role(l.restaurant_id, array['staff']::public.staff_role[]);
  select * into o from public.orders where id = l.order_id for update;
  if p_kind is null or p_kind not in ('returned', 'waste') then raise exception using message = 'INVALID_KIND'; end if;
  if clean_reason is null then raise exception using message = 'REASON_REQUIRED'; end if;
  if o.status = 'cancelled' then raise exception using message = 'INVALID_TRANSITION'; end if;
  if p_kind = 'returned' and not coalesce((select returnable from public.menu_items where id = l.item_id), false) then
    raise exception using message = 'NOT_RETURNABLE';
  end if;
  perform private.apply_void(l, p_qty, p_kind, clean_reason);
end $$;

-- Owner voids list: who removed what, and why.
create function public.void_report(p_from timestamptz, p_to timestamptz) returns json
language plpgsql stable security definer set search_path = '' as $$
declare
  rid uuid := (select restaurant_id from public.staff_members where user_id = (select auth.uid()) and role = 'owner' limit 1);
begin
  if rid is null then raise exception using message = 'FORBIDDEN'; end if;
  return coalesce((
    select json_agg(json_build_object(
      'at', v.at, 'kind', v.kind, 'qty', v.qty, 'reason', v.reason, 'name', l.name, 'option_name', l.option_name,
      'price_fils', l.unit_price_fils * v.qty, 'cost_fils', v.cost_fils, 'by', v.by_user,
      'by_name', coalesce(sm.display_name, case when v.kind = 'guest_removed' then 'Guest' end)
    ) order by v.at desc)
    from public.line_voids v
    join public.order_lines l on l.id = v.line_id
    left join public.staff_members sm on sm.restaurant_id = rid and sm.user_id = v.by_user
    where v.restaurant_id = rid and v.at >= p_from and v.at < p_to
  ), '[]'::json);
end $$;

-- ---------------------------------------------------------------- reports count billed units
create or replace function public.profit_report(p_from timestamptz, p_to timestamptz) returns json
language plpgsql stable security definer set search_path = '' as $$
declare
  rid uuid := (select restaurant_id from public.staff_members where user_id = (select auth.uid()) and role = 'owner' limit 1);
  sales bigint; paid integer; food bigint; missing integer; wages bigint; waste bigint;
begin
  if rid is null then raise exception using message = 'FORBIDDEN'; end if;
  select coalesce(sum(settled_total_fils), 0), count(*) into sales, paid
  from public.visits where restaurant_id = rid and paid_at >= p_from and paid_at < p_to;
  select coalesce(sum(lc.cost_fils), 0), count(*) filter (where not lc.has_cost) into food, missing
  from public.line_costs lc
  join public.order_lines l on l.id = lc.line_id
  join public.orders o on o.id = l.order_id
  where lc.restaurant_id = rid and o.created_at >= p_from and o.created_at < p_to and o.status <> 'cancelled';
  select coalesce(sum(cost_fils), 0) into waste
  from public.line_voids where restaurant_id = rid and kind = 'waste' and at >= p_from and at < p_to;
  select coalesce(round(sum(
    extract(epoch from least(private.shift_end(s), p_to) - greatest(s.started_at, p_from)) * s.rate_fils / 3600
  )), 0) into wages
  from public.shifts s
  where s.restaurant_id = rid and s.started_at < p_to and private.shift_end(s) > p_from;
  return json_build_object(
    'sales_fils', sales, 'food_cost_fils', food, 'wages_fils', wages, 'profit_fils', sales - food - wages,
    'missing_cost_lines', missing, 'paid_visits', paid, 'waste_fils', waste
  );
end $$;
create or replace function public.margin_report(p_from timestamptz, p_to timestamptz, p_hourly boolean default false) returns json
language plpgsql stable security definer set search_path = '' as $$
declare
  rid uuid := (select restaurant_id from public.staff_members where user_id = (select auth.uid()) and role = 'owner' limit 1);
  tz text;
begin
  if rid is null then raise exception using message = 'FORBIDDEN'; end if;
  select timezone into tz from public.restaurants where id = rid;
  -- One row per (venue hour or day, dish, unit price, costed or not). Costed and uncosted lines
  -- stay apart so the page can sum known costs and still flag the dish as missing some.
  return coalesce((
    select json_agg(json_build_object(
      'created_at', g.first_at,
      'order_lines', json_build_array(json_build_object(
        'name', g.name, 'name_ar', g.name_ar, 'quantity', g.qty, 'unit_price_fils', g.unit_price_fils,
        'cost_fils', case when g.has_cost then g.cost end
      ))
    ))
    from (
      select min(o.created_at) as first_at, l.name, l.name_ar, l.unit_price_fils,
             coalesce(lc.has_cost, false) as has_cost,
             sum(l.billed_qty)::bigint as qty, sum(lc.cost_fils)::bigint as cost
      from public.orders o
      join public.order_lines l on l.order_id = o.id
      left join public.line_costs lc on lc.line_id = l.id
      where o.restaurant_id = rid and o.created_at >= p_from and o.created_at < p_to and o.status <> 'cancelled'
      group by date_trunc(case when p_hourly then 'hour' else 'day' end, o.created_at at time zone tz),
               l.name, l.name_ar, l.unit_price_fils, coalesce(lc.has_cost, false)
    ) g
  ), '[]'::json);
end $$;

create or replace function public.menu_signals(p_restaurant uuid) returns json
language sql stable security definer set search_path = '' as $$
  with sold as (
    select l.item_id, sum(l.billed_qty) as qty
    from public.orders o join public.order_lines l on l.order_id = o.id
    where o.restaurant_id = p_restaurant and o.status <> 'cancelled'
      and o.created_at > now() - interval '30 days' and l.item_id is not null
    group by l.item_id
    having sum(l.billed_qty) >= 3
  ),
  ranked as (
    select s.item_id, s.qty, m.available,
           row_number() over (partition by m.category_id order by s.qty desc, m.position) as in_cat,
           row_number() over (order by s.qty desc, m.position) as overall
    from sold s join public.menu_items m on m.id = s.item_id
  ),
  co as (
    select a.item_id, b.item_id as other, count(distinct a.order_id) as n
    from public.orders o
    join public.order_lines a on a.order_id = o.id
    join public.order_lines b on b.order_id = o.id and b.item_id <> a.item_id
    where o.restaurant_id = p_restaurant and o.status <> 'cancelled'
      and o.created_at > now() - interval '60 days'
    group by a.item_id, b.item_id
    having count(distinct a.order_id) >= 3
  ),
  co_top as (
    select item_id, other, row_number() over (partition by item_id order by n desc, other) as k from co
  )
  select json_build_object(
    'popular', coalesce((select json_agg(item_id order by qty desc) from ranked where in_cat <= 2), '[]'::json),
    'quick', coalesce((select json_agg(item_id order by overall) from (
      select item_id, row_number() over (order by overall) as overall from ranked where available
    ) q where overall <= 6), '[]'::json),
    'pairs', coalesce((select json_object_agg(item_id, others) from (
      select item_id, json_agg(other order by k) as others from co_top where k <= 3 group by item_id
    ) p), '{}'::json)
  );
$$;

revoke execute on function public.remove_line(uuid, integer, uuid), public.void_line(uuid, integer, text, text),
  public.void_report(timestamptz, timestamptz) from public, anon;
grant execute on function public.remove_line(uuid, integer, uuid), public.void_line(uuid, integer, text, text),
  public.void_report(timestamptz, timestamptz) to authenticated;
revoke execute on function private.apply_void(public.order_lines, integer, text, text) from public, anon, authenticated;
