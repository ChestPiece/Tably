-- Phase B: invites get an expiry, a send state and one place to create or renew them.
-- The email itself is sent by app/api/invites (server only).

-- The default also gives every invite that already exists a fresh 7 days.
alter table public.staff_invites
  add column expires_at timestamptz not null default now() + interval '7 days',
  add column sent_at timestamptz,
  add column send_error text check (length(send_error) <= 60); -- a code, never an address

-- Sign-up is open, so one restaurant must not be able to use up the shared email quota.
create table private.invite_sends (restaurant_id uuid not null references public.restaurants (id) on delete cascade, at timestamptz not null default now());
create index invite_sends_idx on private.invite_sends (restaurant_id, at);
alter table private.invite_sends enable row level security;

-- Owner: create the invite, or renew it when it exists. Marked 'pending' until finish_invite reports the send.
create function public.create_invite(p_email text) returns json
language plpgsql security definer set search_path = '' as $$
declare
  rid uuid := (select restaurant_id from public.staff_members where user_id = (select auth.uid()) and role = 'owner' limit 1);
  mail text := lower(btrim(coalesce(p_email, '')));
  i public.staff_invites;
  team uuid;
begin
  if rid is null then raise exception using message = 'FORBIDDEN'; end if;
  if mail !~ '^[^@\s]+@[^@\s]+\.[a-z]{2,}$' or length(mail) > 254 then raise exception using message = 'INVALID_EMAIL'; end if;
  -- One at a time per restaurant, so a double tap cannot send twice.
  perform 1 from public.restaurants where id = rid for no key update;

  select m.restaurant_id into team from public.staff_members m join auth.users u on u.id = m.user_id where u.email = mail limit 1;
  if team = rid then raise exception using message = 'ALREADY_ON_TEAM'; end if;
  if team is not null then raise exception using message = 'ON_OTHER_TEAM'; end if;

  select * into i from public.staff_invites where restaurant_id = rid and email = mail;
  if i.sent_at > now() - interval '1 minute' then raise exception using message = 'INVITE_TOO_SOON'; end if;
  if (select count(*) from private.invite_sends where restaurant_id = rid and at > now() - interval '1 day') >= 30 then
    raise exception using message = 'TOO_MANY_INVITES';
  end if;

  delete from private.invite_sends where restaurant_id = rid and at < now() - interval '1 day';
  insert into private.invite_sends (restaurant_id) values (rid);
  insert into public.staff_invites as s (restaurant_id, email, role, sent_at, send_error) values (rid, mail, 'staff', now(), 'pending')
  on conflict (restaurant_id, email) do update
    set token = case when s.expires_at <= now() then gen_random_uuid() else s.token end, -- an expired link stays dead
        expires_at = now() + interval '7 days', sent_at = now(), send_error = 'pending'
  returning * into i;
  return json_build_object('email', i.email, 'role', i.role, 'token', i.token, 'opened_at', i.opened_at, 'expires_at', i.expires_at);
end $$;

-- Owner: record how the send went. p_error null = the mail server accepted it.
create function public.finish_invite(p_token uuid, p_error text) returns void
language sql security definer set search_path = '' as $$
  update public.staff_invites
  set send_error = left(p_error, 60), sent_at = case when p_error is null then sent_at end
  where token = p_token and private.is_owner(restaurant_id);
$$;
revoke execute on function public.create_invite(text), public.finish_invite(uuid, text) from public, anon;
grant execute on function public.create_invite(text), public.finish_invite(uuid, text) to authenticated;

-- Reads and accepts honour the expiry.
create or replace function public.invite_info(p_token uuid) returns json
language plpgsql stable security definer set search_path = '' as $$
declare i public.staff_invites; r public.restaurants;
begin
  select * into i from public.staff_invites where token = p_token;
  if not found then return null; end if;
  select * into r from public.restaurants where id = i.restaurant_id;
  return json_build_object('email', i.email, 'restaurant', r.name, 'logo_url', r.logo_url, 'expired', i.expires_at <= now());
end $$;

create or replace function public.my_invite() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('token', i.token, 'restaurant', r.name)
  from public.staff_invites i join public.restaurants r on r.id = i.restaurant_id
  where i.email = lower(auth.jwt() ->> 'email') and i.expires_at > now()
    and not coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false)
  order by i.created_at limit 1
$$;

create or replace function public.accept_invites() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  mail text := lower(auth.jwt() ->> 'email');
  i public.staff_invites;
begin
  if uid is null or mail is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then return 0; end if;
  if not exists (select 1 from auth.users where id = uid and email_confirmed_at is not null) then return 0; end if;
  if exists (select 1 from public.staff_members where user_id = uid) then return 0; end if;
  select * into i from public.staff_invites where email = mail and expires_at > now() order by created_at limit 1;
  if not found then return 0; end if;
  insert into public.staff_members (restaurant_id, user_id, role) values (i.restaurant_id, uid, i.role);
  delete from public.staff_invites where token = i.token;
  return 1;
end $$;

create or replace function public.accept_invite(p_token uuid, p_name text default null) returns json
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  mail text := lower(auth.jwt() ->> 'email');
  i public.staff_invites;
  m public.staff_members;
  rname text;
  clean text := left(nullif(btrim(coalesce(p_name, '')), ''), 60);
begin
  if uid is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception using message = 'AUTH_REQUIRED';
  end if;
  select * into i from public.staff_invites where token = p_token;
  if not found then return json_build_object('status', 'invalid'); end if;
  select name into rname from public.restaurants where id = i.restaurant_id;
  if i.expires_at <= now() then return json_build_object('status', 'expired', 'restaurant', rname); end if;
  update public.staff_invites set opened_at = coalesce(opened_at, now()) where token = p_token;
  if mail is distinct from i.email then
    return json_build_object('status', 'wrong_email', 'restaurant', rname, 'email', i.email);
  end if;
  if not exists (select 1 from auth.users where id = uid and email_confirmed_at is not null) then
    return json_build_object('status', 'unconfirmed', 'restaurant', rname);
  end if;
  select * into m from public.staff_members where user_id = uid;
  if found and m.restaurant_id <> i.restaurant_id then
    return json_build_object('status', 'already_member', 'restaurant', (select name from public.restaurants where id = m.restaurant_id));
  end if;
  if not found then
    insert into public.staff_members (restaurant_id, user_id, role, display_name) values (i.restaurant_id, uid, i.role, clean);
  elsif clean is not null and m.display_name is null then
    update public.staff_members set display_name = clean where user_id = uid;
  end if;
  delete from public.staff_invites where token = p_token;
  return json_build_object('status', 'joined', 'restaurant', rname);
end $$;

-- An expired invite must not stop someone from opening their own restaurant. Only that check changed.
create or replace function public.create_restaurant(p_name text, p_currency text, p_timezone text, p_second_lang text, p_tables integer)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  clean text := btrim(coalesce(p_name, ''));
  base text;
  rid uuid;
  mail text;
begin
  select lower(email) into mail from auth.users where id = uid and not is_anonymous and email_confirmed_at is not null;
  if uid is null or mail is null then
    raise exception using message = 'AUTH_REQUIRED';
  end if;
  -- ponytail: one restaurant per account in the beta; lift this with a restaurant switcher.
  if exists (select 1 from public.staff_members where user_id = uid and role = 'owner') then
    raise exception using message = 'ALREADY_OWNER';
  end if;
  if exists (select 1 from public.staff_members where user_id = uid) then
    raise exception using message = 'ALREADY_STAFF';
  end if;
  if exists (select 1 from public.staff_invites where email = mail and expires_at > now()) then
    raise exception using message = 'HAS_INVITE';
  end if;
  if length(clean) not between 1 and 60
     or coalesce(p_currency, '') !~ '^[A-Z]{3}$'
     or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_timezone)
     or (p_second_lang is not null and p_second_lang <> 'ar')
     or coalesce(p_tables, 0) not between 1 and 50 then
    raise exception using message = 'INVALID_INPUT';
  end if;

  base := left(btrim(regexp_replace(lower(clean), '[^a-z0-9]+', '-', 'g'), '-'), 30);
  if base = '' then base := 'r'; end if;

  insert into public.restaurants (slug, name, name_ar, currency, timezone, second_lang)
  values (base || '-' || left(private.new_slug(), 6), clean, '', p_currency, p_timezone, p_second_lang)
  returning id into rid;
  insert into public.staff_members (restaurant_id, user_id, role) values (rid, uid, 'owner');
  insert into public.categories (restaurant_id, name, name_ar) values (rid, 'Menu', case when p_second_lang = 'ar' then 'القائمة' else '' end);
  insert into public.tables (restaurant_id, number) select rid, n from generate_series(1, p_tables) n;
  return rid;
end $$;
