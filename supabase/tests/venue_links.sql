-- Run with execute_sql; rolls back.
begin;
do $$
declare r uuid := (select id from public.restaurants limit 1);
begin
  update public.restaurants set website_url = 'https://example.com', maps_url = 'https://maps.app.goo.gl/x' where id = r;
  begin
    update public.restaurants set facebook_url = 'http://facebook.com/x' where id = r;
    raise exception 'http accepted';
  exception when check_violation then null; end;
  begin
    update public.restaurants set tiktok_url = 'javascript:alert(1)' where id = r;
    raise exception 'javascript accepted';
  exception when check_violation then null; end;
  raise notice 'venue_links ok';
end $$;
rollback;
