-- Venue WiFi. Owner-only table; seated guests read it through guest_wifi().
-- Not a column on restaurants: that row is readable by anyone with the link.
create table public.restaurant_wifi (
  restaurant_id uuid primary key references public.restaurants on delete cascade,
  ssid text not null check (length(ssid) between 1 and 32),
  password text not null default '' check (length(password) <= 63),
  security text not null default 'WPA' check (security in ('WPA', 'WEP', 'nopass'))
);
alter table public.restaurant_wifi enable row level security;

create policy "owner manages wifi" on public.restaurant_wifi for all to authenticated
  using (private.is_owner(restaurant_id)) with check (private.is_owner(restaurant_id));

grant select, insert, update, delete on public.restaurant_wifi to authenticated;

-- WiFi for a visit the caller sits at (open visits only). Null when not seated or unset.
create function public.guest_wifi(p_visit uuid) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('ssid', w.ssid, 'password', w.password, 'security', w.security)
  from public.visits v
  join public.restaurant_wifi w on w.restaurant_id = v.restaurant_id
  where v.id = p_visit and p_visit in (select private.my_open_visit_ids())
$$;

revoke execute on function public.guest_wifi(uuid) from public;
grant execute on function public.guest_wifi(uuid) to anon, authenticated;
