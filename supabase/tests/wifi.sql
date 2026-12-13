-- WiFi: only the owner reads the table; guests get it only through guest_wifi() while seated.
begin;
insert into public.restaurant_wifi (restaurant_id, ssid, password)
select id, 'TestNet', 'pw12345678' from public.restaurants limit 1;

set local role anon;
do $$ begin
  if (select count(*) from public.restaurant_wifi) <> 0 then raise exception 'anon sees wifi rows'; end if;
  if public.guest_wifi((select id from public.visits limit 1)) is not null then raise exception 'unseated guest got wifi'; end if;
end $$;
reset role;

set local role authenticated;
do $$ begin
  if (select count(*) from public.restaurant_wifi) <> 0 then raise exception 'non-owner sees wifi'; end if;
end $$;
rollback;
select 'ok' as result;
