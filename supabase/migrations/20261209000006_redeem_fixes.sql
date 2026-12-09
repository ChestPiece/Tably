-- Review fixes for 20261209000005_redeem.sql. Test: redeem.sql.
-- 1. Discounts never exceed the bill: an order cancelled after a reward was applied can't make the
--    settled total negative (record_payment settles visit_total - visit_discounts).
-- 2. A free item with no dish (or a deleted one) has no price: staff must type the amount; null no
--    longer means "the whole bill".

create or replace function private.visit_discounts(p_visit uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select least(coalesce(sum(discount_fils), 0)::integer, private.visit_total(p_visit))
  from public.offers where used_visit_id = p_visit;
$$;

create or replace function public.redeem_offer(p_offer uuid, p_visit uuid, p_discount_fils integer default null) returns integer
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
  if o.kind = 'free_item' and p_discount_fils is null
     and not exists (select 1 from public.menu_items where id = o.item_id) then
    raise exception using message = 'INVALID_DISCOUNT';
  end if;

  total := private.visit_total(v.id);
  given := least(coalesce(p_discount_fils, private.offer_cap(o, total)), private.offer_cap(o, total),
                 total - private.visit_discounts(v.id));
  if given < 1 then raise exception using message = 'NO_DISCOUNT'; end if;
  update public.offers set used_at = now(), used_visit_id = v.id, discount_fils = given where id = o.id;
  return given;
end $$;
