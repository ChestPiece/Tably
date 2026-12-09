-- Return loop phase 1 (spec 2026-12-09): recognise a guest across visits by phone, per restaurant.
-- A guests row exists only with consent. Guests write only through link_guest, which answers
-- {is_new, has_reward} and nothing else (a typed number is self-claimed, never verified).
-- Staff never read guests; they see orders.guest_visit_no. Test: guests.sql.

create table public.guests (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants on delete cascade,
  phone text not null check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  name text check (name is null or length(name) between 1 and 40),
  email text check (email is null or length(email) <= 200),
  consent_at timestamptz not null default now(),
  first_visit_at timestamptz not null default now(),
  last_visit_at timestamptz not null default now(),
  visit_count integer not null default 0,
  created_at timestamptz not null default now(),
  unique (restaurant_id, phone),
  unique (id, restaurant_id)
);
create index guests_restaurant_created_idx on public.guests (restaurant_id, created_at desc);

alter table public.guests enable row level security;
create policy "owner reads" on public.guests for select to authenticated using ((select private.is_owner(restaurant_id)));
create policy "owner updates" on public.guests for update to authenticated
  using ((select private.is_owner(restaurant_id))) with check ((select private.is_owner(restaurant_id)));
create policy "owner deletes" on public.guests for delete to authenticated using ((select private.is_owner(restaurant_id)));
revoke all on public.guests from anon, authenticated;
grant select, update, delete on public.guests to authenticated;

alter table public.visit_guests
  add column guest_id uuid,
  add column visit_no integer,
  add column phone_tries smallint not null default 0,
  add constraint visit_guests_guest_restaurant_fkey
    foreign key (guest_id, restaurant_id) references public.guests (id, restaurant_id) on delete set null (guest_id);
create index visit_guests_guest_idx on public.visit_guests (guest_id);

alter table public.orders add column guest_visit_no integer;

-- The board reads orders, not visit_guests: snapshot the guest's visit number onto each order.
create function private.snapshot_visit_no() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  select visit_no into new.guest_visit_no from public.visit_guests where id = new.guest_id;
  return new;
end $$;
create trigger orders_snapshot_visit_no before insert on public.orders
  for each row execute function private.snapshot_visit_no();
revoke execute on function private.snapshot_visit_no() from public, anon, authenticated;

create function public.link_guest(p_visit uuid, p_phone text, p_name text default null, p_email text default null, p_consent boolean default false)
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
    return json_build_object('is_new', g.visit_no = 1, 'has_reward', false);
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
  else
    update public.guests set name = coalesce(left(nullif(btrim(p_name), ''), 40), name),
      email = coalesce(left(nullif(btrim(p_email), ''), 200), email), consent_at = now()
    where id = gu.id;
  end if;

  -- One count per visit, however many devices of this guest sit at the table.
  select vg.visit_no into no from public.visit_guests vg
  where vg.visit_id = g.visit_id and vg.guest_id = gu.id and vg.id <> g.id limit 1;
  if no is null then
    update public.guests set visit_count = visit_count + 1, last_visit_at = now()
    where id = gu.id returning visit_count into no;
  end if;

  update public.visit_guests set guest_id = gu.id, visit_no = no where id = g.id;
  update public.orders set guest_visit_no = no where guest_id = g.id;
  return json_build_object('is_new', no = 1, 'has_reward', false);
end $$;
revoke execute on function public.link_guest(uuid, text, text, text, boolean) from public, anon;
grant execute on function public.link_guest(uuid, text, text, text, boolean) to authenticated;
