-- Guest themes: the owner picks one designed look (lib/themes.ts); the accent colour still sits on top.
-- Public: guests need it to paint the page, so it lives on the public restaurants row.
alter table public.restaurants
  add column theme text not null default 'classic'
    check (theme in ('classic', 'bistro', 'fresh', 'street', 'grill', 'noir'));
