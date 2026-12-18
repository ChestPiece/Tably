-- Venue links on the guest scan page: website, Facebook, TikTok, Google profile.
-- Public links, so they live on the public restaurants row.
alter table public.restaurants
  add column website_url  text check (website_url  is null or (website_url  ~ '^https://\S+$' and length(website_url)  <= 500)),
  add column facebook_url text check (facebook_url is null or (facebook_url ~ '^https://\S+$' and length(facebook_url) <= 500)),
  add column tiktok_url   text check (tiktok_url   is null or (tiktok_url   ~ '^https://\S+$' and length(tiktok_url)   <= 500)),
  add column maps_url     text check (maps_url     is null or (maps_url     ~ '^https://\S+$' and length(maps_url)     <= 500));
