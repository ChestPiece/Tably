-- Return loop phase 2 (spec 2026-12-09, plan docs/superpowers/plans/2026-12-09-return-loop-phase2.md).
-- offers: personal rewards the owner sends by hand. Owner CRUD through RLS; staff and guests never read
-- the table (staff use open_rewards / redeem_offer, guests only learn has_reward from link_guest).
-- visit_feedback gains handled_at / handled_action for the owner's "Needs a reply" queue.
-- link_guest: has_reward is real now, and a phone already linked to 3 visits in 24 h is silently not linked.
-- Test: offers.sql.

create table public.offers (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants on delete cascade,
  guest_id uuid not null,
  source_visit_id uuid references public.visits on delete set null,
  kind text not null check (kind in ('percent', 'fixed', 'free_item', 'min_spend')),
  percent smallint check (percent between 1 and 100),
  amount_fils integer check (amount_fils > 0),
  min_spend_fils integer,
  item_id uuid,
  label text not null check (length(label) between 1 and 60),
  note text check (note is null or length(note) <= 280),
  expires_at timestamptz not null default now() + interval '30 days',
  sent_at timestamptz,
  used_at timestamptz,
  used_visit_id uuid references public.visits on delete set null,
  discount_fils integer check (discount_fils >= 0),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  foreign key (guest_id, restaurant_id) references public.guests (id, restaurant_id) on delete cascade,
  foreign key (item_id, restaurant_id) references public.menu_items (id, restaurant_id) on delete set null (item_id),
  check ((kind = 'percent') = (percent is not null)),
  check (kind not in ('fixed', 'min_spend') or amount_fils is not null),
  check ((kind = 'min_spend') = (min_spend_fils is not null)),
  check (min_spend_fils is null or min_spend_fils > amount_fils)
);
create index offers_pending_idx on public.offers (restaurant_id, guest_id) where used_at is null;
create index offers_guest_idx on public.offers (guest_id);
create index offers_used_visit_idx on public.offers (used_visit_id);

alter table public.offers enable row level security;
create policy "owner reads" on public.offers for select to authenticated using ((select private.is_owner(restaurant_id)));
create policy "owner inserts" on public.offers for insert to authenticated with check ((select private.is_owner(restaurant_id)));
create policy "owner updates" on public.offers for update to authenticated
  using ((select private.is_owner(restaurant_id))) with check ((select private.is_owner(restaurant_id)));
create policy "owner deletes" on public.offers for delete to authenticated using ((select private.is_owner(restaurant_id)));
revoke all on public.offers from anon, authenticated;
grant select, insert, update, delete on public.offers to authenticated;

alter table public.visit_feedback
  add column handled_at timestamptz,
  add column handled_action text check (handled_action in ('offer', 'thanked', 'dismissed'));
create policy "owner marks handled" on public.visit_feedback for update to authenticated
  using ((select private.is_owner(restaurant_id))) with check ((select private.is_owner(restaurant_id)));
grant update (handled_at, handled_action) on public.visit_feedback to authenticated;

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
    return json_build_object('has_reward', private.has_reward(g.guest_id));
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
  elsif (select count(distinct vg.visit_id) from public.visit_guests vg
         where vg.guest_id = gu.id and vg.visit_id <> g.visit_id and vg.joined_at > now() - interval '24 hours') >= 3 then
    -- Per-phone limit: a number linked to 3 other visits today is not linked again. No error, so the
    -- reply never says the number is known.
    return json_build_object('has_reward', false);
  end if;
  -- An existing guest's row is never changed here: anyone can type a number.

  -- One count per visit, however many devices of this guest sit at the table.
  select vg.visit_no into no from public.visit_guests vg
  where vg.visit_id = g.visit_id and vg.guest_id = gu.id and vg.id <> g.id limit 1;
  if no is null then
    update public.guests set visit_count = visit_count + 1, last_visit_at = now()
    where id = gu.id returning visit_count into no;
  end if;

  update public.visit_guests set guest_id = gu.id, visit_no = no where id = g.id;
  update public.orders set guest_visit_no = no where guest_id = g.id;
  return json_build_object('has_reward', private.has_reward(gu.id));
end $$;

create function private.has_reward(p_guest uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.offers where guest_id = p_guest and used_at is null and expires_at > now());
$$;
revoke execute on function private.has_reward(uuid) from public, anon, authenticated;
