-- Phase C: remove staff, delete accounts, hand over or close a restaurant.
-- The rules live in triggers, so the app, the API and the Supabase dashboard all meet the same ones.

-- Who deleted what, without names or emails. Ids of deleted logins point at nothing.
create table private.deletion_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  action text not null check (action in ('staff_removed', 'staff_account_deleted', 'own_account_deleted', 'ownership_transferred', 'restaurant_closed', 'restaurant_reopened')),
  restaurant_id uuid,
  actor_id uuid,
  target_id uuid
);
alter table private.deletion_log enable row level security;

-- ---------------------------------------------------------------- leaving a team

create function private.staff_leaves() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'owner' and (tg_op = 'DELETE' or new.role <> 'owner') then
    -- The lock makes two owners removing each other wait in line. No row = closed, or already being deleted.
    perform 1 from public.restaurants where id = old.restaurant_id and closed_at is null for no key update;
    if found and not exists (
      select 1 from public.staff_members where restaurant_id = old.restaurant_id and role = 'owner' and user_id <> old.user_id
    ) then
      raise exception using message = 'LAST_OWNER';
    end if;
  end if;
  if tg_op = 'UPDATE' then return new; end if;

  -- The hours already worked stay in the wage totals.
  update public.shifts
  set ended_at = coalesce(ended_at, least(now(), started_at + interval '14 hours')), staff_name = coalesce(old.display_name, staff_name)
  where restaurant_id = old.restaurant_id and user_id = old.user_id;
  delete from public.staff_pay where restaurant_id = old.restaurant_id and user_id = old.user_id;
  insert into private.deletion_log (action, restaurant_id, actor_id, target_id) values ('staff_removed', old.restaurant_id, auth.uid(), old.user_id);
  return old;
end $$;

-- ---------------------------------------------------------------- closing a restaurant

alter table public.restaurants add column closed_at timestamptz;

create function private.restaurant_closes() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.closed_at is not distinct from old.closed_at then return new; end if;
  if new.closed_at is not null then
    if exists (select 1 from public.visits where restaurant_id = new.id and closed_at is null) then
      raise exception using message = 'VISITS_OPEN';
    end if;
    new.closed_at := now();
    delete from public.staff_invites where restaurant_id = new.id;
  end if;
  insert into private.deletion_log (action, restaurant_id, actor_id)
  values (case when new.closed_at is null then 'restaurant_reopened' else 'restaurant_closed' end, new.id, auth.uid());
  return new;
end $$;
create trigger restaurants_close before update of closed_at on public.restaurants
  for each row execute function private.restaurant_closes();

-- Nobody can sit down at a closed restaurant. The share lock makes a scan wait for a close in progress.
create function private.visit_opens() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.restaurants where id = new.restaurant_id and closed_at is null for share;
  if not found then raise exception using message = 'TABLE_NOT_FOUND'; end if;
  return new;
end $$;
create trigger visits_open before insert on public.visits
  for each row execute function private.visit_opens();

create trigger staff_members_leave before delete or update of role on public.staff_members
  for each row execute function private.staff_leaves();

-- QR pages read the table through this, so a closed restaurant answers "not found".
create or replace function public.table_info(p_slug text) returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'table_number', t.number,
    'restaurant_id', r.id,
    'pin_required', r.pin_required and t.pin is not null
  )
  from public.tables t join public.restaurants r on r.id = t.restaurant_id
  where t.qr_slug = p_slug and r.closed_at is null
$$;

-- ---------------------------------------------------------------- accounts

-- Owner deletes a staff member's login. Never another owner, never someone else's team.
create function public.delete_staff_account(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  m public.staff_members;
begin
  select t.* into m from public.staff_members t
  join public.staff_members o on o.restaurant_id = t.restaurant_id and o.user_id = uid and o.role = 'owner'
  where t.user_id = p_user and t.role = 'staff' for update of t;
  if not found then raise exception using message = 'FORBIDDEN'; end if;
  insert into private.deletion_log (action, restaurant_id, actor_id, target_id) values ('staff_account_deleted', m.restaurant_id, uid, p_user);
  delete from public.staff_members where user_id = p_user;
  delete from auth.users where id = p_user;
end $$;

-- Owner hands the restaurant to a staff member and stays on as staff.
create function public.transfer_ownership(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  rid uuid := (select restaurant_id from public.staff_members where user_id = uid and role = 'owner' limit 1);
begin
  if rid is null then raise exception using message = 'FORBIDDEN'; end if;
  perform 1 from public.restaurants where id = rid for no key update;
  update public.staff_members m set role = 'owner'
  from auth.users u
  where m.restaurant_id = rid and m.user_id = p_user and m.role = 'staff' and u.id = m.user_id and u.email_confirmed_at is not null;
  if not found then raise exception using message = 'NOT_FOUND'; end if;
  update public.staff_members set role = 'staff' where restaurant_id = rid and user_id = uid;
  insert into private.deletion_log (action, restaurant_id, actor_id, target_id) values ('ownership_transferred', rid, uid, p_user);
end $$;

-- Anyone with an email account deletes their own. The last owner of an open restaurant is refused (LAST_OWNER).
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  m public.staff_members;
begin
  if uid is null or not exists (select 1 from auth.users where id = uid and not is_anonymous) then
    raise exception using message = 'AUTH_REQUIRED';
  end if;
  select * into m from public.staff_members where user_id = uid;
  insert into private.deletion_log (action, restaurant_id, actor_id, target_id) values ('own_account_deleted', m.restaurant_id, uid, uid);
  delete from public.staff_members where user_id = uid;
  -- Only possible when the restaurant is closed: nobody is left to answer for guest phone numbers, so they go too.
  if m.role = 'owner' and not exists (select 1 from public.staff_members where restaurant_id = m.restaurant_id and role = 'owner') then
    delete from public.staff_members where restaurant_id = m.restaurant_id;
    delete from public.guests where restaurant_id = m.restaurant_id;
  end if;
  delete from auth.users where id = uid;
end $$;

revoke execute on function public.delete_staff_account(uuid), public.transfer_ownership(uuid), public.delete_my_account() from public, anon;
grant execute on function public.delete_staff_account(uuid), public.transfer_ownership(uuid), public.delete_my_account() to authenticated;
