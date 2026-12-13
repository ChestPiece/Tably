-- Phase D: the phone field is optional and a notice sits under it, so there is no consent checkbox any more.
-- Only the CONSENT_REQUIRED check is gone. p_consent stays as an ignored argument, so phones that are
-- already open keep working. guests.consent_at now records when the notice was shown.
-- Test: guests.sql.

create or replace function public.link_guest(p_visit uuid, p_phone text, p_name text default null, p_email text default null, p_consent boolean default false)
returns json language plpgsql security definer set search_path = '' as $$
declare
  g public.visit_guests := private.guest_in(p_visit);
  gu public.guests;
  no integer;
begin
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

comment on column public.guests.consent_at is 'When the guest saw the notice under the phone field and gave a number.';
