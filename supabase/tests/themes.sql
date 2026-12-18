-- Run with execute_sql; rolls back.
begin;
do $$
declare r uuid := (select id from public.restaurants limit 1);
begin
  if (select theme from public.restaurants where id = r) is null then raise exception 'no default'; end if;
  update public.restaurants set theme = 'noir' where id = r;
  begin
    update public.restaurants set theme = 'purple' where id = r;
    raise exception 'unknown theme accepted';
  exception when check_violation then null; end;
  raise notice 'themes ok';
end $$;
rollback;
