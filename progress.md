# Tably progress log

Running log of field feedback, decisions and work, so context carries across sessions. Newest first.

## 2026-12-18 — Landing update, review fixes, responsive pass
- **Review fixes** (guest): an unsent order sends itself only in its own visit and within 30 min (`autoSendOk`, `lib/memory.ts`); an expired token on weak WiFi keeps the saved screen; only the newest visit reload paints.
- **Other fixes**: first-join failure now resyncs; owner Home/Orders reload after Live board; pay/close/call buttons stay busy until the server answers; dark themes have their own status colours; logo/cover Remove saves at once; QR cards mention WiFi only when set; failed reads show retry (admin, staff, QR, login, invite link) instead of empty screens or a dead link.
- **Landing**: dropped the false shared order (each phone sends its own, the table shares one bill); added links/WiFi, usual reorder, return guests, staff controls, menu import, six themes, POS and WiFi questions.
- **Checked**: live walk on Elclassico table 2 (guest order, serve, cash, closed); owner, staff, guest screens at 320 to 1920, no overflow or console errors.
- Open: the guest reaches WiFi only after a first order (table view needs one). Table 1 on Elclassico still has an old open visit.

## 2026-12-18 — Slow network: crash, resume, live updates
Owner demo problems: guest got "Something went wrong" after ordering; refresh showed "Setting your table…"; guest, staff and owner screens needed a manual refresh to see status. Plan: `~/.claude/plans/load-up-the-superpower-lively-puddle-of-946ddcf0-59cd-4a08-a0a1-e82efaf5f695.md`.
- **Crash cause**: a realtime UPDATE for an order whose INSERT fetch was still in flight appended a row with no `order_lines`; `TableView` threw. Guest UPDATE handler now fetches the whole order instead, and a fetch for a row already on screen adds only its lines (out-of-order fetches can't roll status back). `TableView` also falls back to `[]`.
- **Self-healing realtime**: `lib/use-live-channel.ts`, used by `GuestApp`, `StaffBoard` and owner `use-live-refresh.ts`. Rebuilds a dead channel with backoff (1/2/5/10 s), resyncs after a rejoin, on tab return and on `online`, and polls the full load every 10 s only while realtime is down. Note: supabase-js 2.119 swallows the heartbeat "disconnected" status, so wake/online handling does the reconnect instead.
- **Instant resume**: `saveSnapshot`/`loadSnapshot` in `lib/memory.ts` (localStorage `tably-visit-<tableSlug>`, 12 h, cleared on leaving the visit and by Forget me). Boot paints the last screen at once; a failed server check keeps it and the hook retries. First scans see the menu skeleton instead of "Setting your table…".
- **Offline order queue**: a network failure keeps the pending order (same request id) and auto-sends it on `online` and every 10 s, also after a reload. Copy `orderQueued`.
- **Staff taps**: the card frees after 400 ms (double-tap guard), not after the server; taps queue per card so the next `p_from` is right. Refusal still reloads (rollback).
- Not done: optimistic guest waiter/bill taps; phase 5 measuring (menu caching, lazy sheets); service worker (later plan). Live phone run on Slow 3G with staff + guest still to do.

## 2026-12-18 — Arabic Pizza pilot venue live
- Restaurant, brand, 6 tables, 72-item menu and all photos are on the live DB for the owner account. Details, slugs and data notes: `docs/pilots/arabic-pizza.md`.
- Bug caught on the phone check: PKR has 0 minor digits in `Intl`, the loader stored prices x100 (pizza showed PKR 53,000). Fixed in data. Any future PKR import must store whole rupees.
- Verified on production at phone size: test order reached `/staff`, cancelled, table closed.
- To do with the owner: square or white logo (wide red wordmark is cropped on the orange card), opening hours, Google review link, drinks.

## 2026-12-18 — Field visits and venue links

### Field visits (2026-12-17, 5 restaurants)
- **Arabic Pizza Hit** (fast food, dine-in + lots of delivery; dine-in guests order at the table). Good conversation with the owner. Today they only have a system that punches orders. He is nervous about switching straight to Tably, but liked the QR idea. On scan he wants guests to see the menu and ordering plus his socials (Instagram, Facebook, etc.), website, Google profile and Google review. Goal: more traffic to his channels. His doubts: lazy guests may not bother to scan, and regulars just ask for "the same as last time".
- **Fabbies**: good conversation, understood the concept and benefits, asked for a follow-up visit.
- **Blum**: owner present but busy; gave his number for a follow-up.
- Two others: already use a system; owners are working on that step themselves.

### Problems heard
1. Most good restaurants already run a POS and think it is enough. How do we prove Tably brings results?
2. They fear moving their whole setup at once.
3. Some have order takers with tablets (many staff hired for it). Guest QR ordering competes with those staff.
4. Guest adoption: why would a lazy guest scan instead of asking staff?

### Answers so far
- A scan must give the guest something: WiFi password (`WifiCard`, WiFi QR on cards), venue links, and "your usual" one-tap reorder for regulars (`lib/memory.ts`).
- Built: **venue links** on the scan page (plan: `~/.claude/plans/so-i-went-to-effervescent-star-of-298013d0-4f5d-435b-bf7a-cd95bce48f9b.md`).
  - Migration `supabase/migrations/20261218000001_venue_links.sql` (applied to live DB 2026-12-18): `restaurants.website_url`, `facebook_url`, `tiktok_url`, `maps_url` (https only, <= 500).
  - Guest: `components/guest/VenueLinks.tsx` on the welcome screen and table view (Instagram, Facebook, TikTok, Website, Find us on Google, Review us on Google). Replaces the single Instagram link on the table view.
  - Owner: "Links" group in Settings (`SettingsForm.tsx`), under the Google review field.
  - QR card copy: "Scan for menu, WiFi and ordering" (`app/admin/qr/page.tsx`).
  - Test: `supabase/tests/venue_links.sql`.

### Open threads (next brainstorm)
- Proof for POS venues: start with links + WiFi only (no workflow change), then show scan and order counts as evidence.
- Order-taker tablets: Tably as the order takers' own tool (staff place orders for a table).
- Not yet verified on a phone (`npm run dev` + `npm run phone`). Not committed.
