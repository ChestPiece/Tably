# Tably — remaining tasks

Updated 2026-11-17. Tick items here as they land. Plan: `docs/superpowers/specs/2026-11-16-qr-ordering-design.md`.

## Done so far
- [x] Supabase schema, RLS, RPCs, realtime (`supabase/migrations/20261116000001_ordering_schema.sql`), seed, SQL flow test (`supabase/tests/ordering_flow.sql` → `ALL_TESTS_PASSED`)
- [x] Guest app (`/t/[slug]`), staff board (`/staff`), owner admin (`/admin`, `/admin/qr`), dev launcher (`/dev`)
- [x] Staff sign-up mode on `/staff/login` (for invited staff)
- [x] `tsc` and `eslint` clean
- [x] Tailwind wired via `@tailwindcss/turbopack` loader in `next.config.ts` (pages were unstyled before)
- [x] Smoke check in browser (390x844): `/dev` → owner sign-in → T6 welcome → menu, no console errors
- [x] Sufra v2 brand port, all surfaces (plan `docs/superpowers/plans/2026-11-16-sufra-port.md`, ledger `.superpowers/sdd/2026-11-16-sufra-port/progress.md`)
- [x] Owner polish 2026-11-17: collapsible admin sidebar (cookie-persisted), phone layouts, dish editor with EN/AR tabs, help text on the table QR menu
- [x] Staff roles 2026-11-17: Front desk / Kitchen / Waiter via invite + role select (`20261117000001`, `20261117000002`); RPCs enforce roles, UI hides what a role can't do; `supabase/tests/staff_roles.sql` → `ALL_TESTS_PASSED`
- [x] Kitchen board redesign 2026-11-17 ("Line + pass", mockups in `brand-demos/kds/`): oldest-first line dealt into columns, pass list, "To cook" totals, "N more below" pill, 6 s undo toast (`revert_order`, `20261117000003`); stress-tested with 40 tickets at 1280 / 390, light + dark, EN + AR
- [x] Partial live E2E 2026-11-17: guest T1 order → staff start/ready/served → call waiter resolved → cancel with reason → owner Orders view; fixed guest clock using browser timezone instead of `VENUE_TZ`

- [x] Brand kit phase 1 2026-11-27 (spec `docs/superpowers/specs/2026-11-27-brand-kit-menu-psychology-design.md`, plan `docs/superpowers/plans/2026-11-27-brand-kit.md`): brand colour with contrast guard, logo swatches, 4 vibes, cover, welcome note, Instagram, live preview in Settings + setup, branded QR cards
- [x] Applied `20261127000001_brand_kit.sql` on the live DB 2026-11-27; `brand_kit.sql` passes; browser-checked Settings, guest page, AR fonts, QR cards
- [x] Brand kit phase 2 2026-11-28 (plan `docs/superpowers/plans/2026-11-28-menu-psychology.md`): tags + auto Popular, featured hero, quick picks, add-ons in `place_order`, owner pairings + co-order fallback, one pairing nudge (toast after add, cart row), owner home avg order + suggestion share
- [x] Brand kit phase 3 2026-11-28 (plan `docs/superpowers/plans/2026-11-28-return-loop.md`): thank-you screen with 1-5 rating + note, Google review link and Instagram for every rater, owner Feedback page (low ratings flagged), device memory (welcome back, order your usual, forget me)
- [x] Guest return loop phase 1 2026-12-09 (spec `docs/superpowers/specs/2026-12-09-guest-return-loop-design.md`, plan `docs/superpowers/plans/2026-12-09-return-loop-phase1.md`): optional phone with consent on welcome (`link_guest`, per-restaurant `guests`), visit number on every order, "New guest" / "Visit N" badge on the staff board, rating at bill time while seated, 1-2 stars raise an `unhappy` alert in the calls tray
- [x] Audit fixes 2026-12-12 (`docs/audit-report.md`, `docs/final-implementation-report.md`): data safety, emailed invites, transfer / close / delete accounts, local phone numbers, privacy page, fewer requests, smaller uploads. Migrations `20261212000001` to `…04` applied; all SQL tests pass; browser-checked. Not deployed
- [ ] Invite emails: set `SUPABASE_SECRET_KEY`, SMTP, redirect URLs and both templates, then receive one real invite
- [ ] Return loop live walk: two phones, new badge, Visit 2 on the second visit, 1-star rating shows the unhappy chip live; dark + light, EN + AR
- [x] Return loop phase 2 blocker 2026-12-09: staff confirm at the bill (name + last 4 digits) instead of OTP, owner "Delete guest" (RLS delete, offers cascade), per-phone limit (a phone on 3 other visits in 24 h is silently not linked)
- [x] Return loop phase 2 2026-12-09 (plan `docs/superpowers/plans/2026-12-09-return-loop-phase2.md`): offers (percent / fixed / free item / min spend, single use, 30-day default expiry), owner "Needs a reply" queue on the Feedback page, `wa.me` message link, generic reward card on the next scan, staff Apply at the bill (`redeem_offer`, server cap), net settle
- [ ] Return loop phase 2 live walk: owner sends an offer from the queue (WhatsApp opens with the text), guest re-scans with the same phone and sees the reward card, staff see the Reward badge, apply it at the bill and the settled total is net; dark + light, EN + AR, 1280x800 and 390x844
- [ ] Return loop phase 3: guests dashboard (new / returning / lapsed, profile timeline), `guest_report` with the 5 metrics (return rate, offer ROI, saved guests, bill new vs returning, rating trend), 2-week baseline

## 1. End-to-end test (live Playwright, guest 390x844, staff 1280x800)
- [ ] Guest "Sara" at T6 orders 2× Signature + Hotshots + Cola = AED 81
- [ ] Staff board chimes, ticket shows "Sara" + "New table"
- [x] Advance received → preparing → ready → served; guest tracker updates live
- [ ] Second guest "Ali" joins T6, orders; table bill shows both
- [ ] Call waiter + Request bill appear on staff board; resolve them
- [ ] Staff records card payment, closes table (cash path checked 2026-12-12); old guest link shows "visit ended"
- [ ] Cancel-with-reason path; ordering paused path; table PIN on path
- [ ] Repeat guest flow in Arabic (RTL layout check)
- [ ] Owner admin: add/edit item with photo upload, sold-out toggle, add table, new link, QR sheet print view, staff invite + sign-up
- [ ] Screenshot + console check at every step

## 2. Design fixes found in baseline
- [x] Remove the featured card on the menu (repeats first list item and the welcome photo)
- [x] Remove uppercase "BESTSELLER" eyebrow over the featured title (banned pattern)
- [ ] Replace the cola photo (shows real Coca-Cola branding)
- [x] Arabic language toggle on welcome is not using the Arabic font (IBM Plex Sans `adjustFontFallback: false`)

## 3. Design pass (per screen group: guest, staff, owner)
Skills: `web-design-engineer` (lead), `no-ai-design-slop` (gate), `localization-design`, `better-typography`, `dark-mode-design` (staff), `number-details`, `form-design`, `loading-states`, `error-handling-ux`, `interfaces-that-feel`. Inspo MCP: one `recommend` + 1–2 `search_screens` + 3–5 `get_screen` per group.
- [x] Guest: welcome, menu, item sheet, cart, order tracker, table bill, ended/paused states
- [x] Staff: login, live board, calls panel, tables & bills
- [x] Owner: menu admin, tables, QR sheet, settings, staff invites
- [x] Loading, empty and error states on every screen (2026-11-25: `loading.tsx` + `error.tsx` for admin, staff, guest; root `not-found` + `global-error`)
- [x] Roles merged to Owner + Staff 2026-11-17 (`20261119000001_two_roles.sql`)
- [ ] Automatic profit 2026-11-17: dish costs, hourly rates, shifts, Profit page (`20261119000002_profit.sql`). Code done; apply both migrations, run `staff_roles.sql` + `costs.sql`, browser check
- [ ] Live E2E with a real staff login (invite, sign up, Shift mode creates a shift, owner sees wages)

## 4. Accessibility
- [ ] `accessibility-audit` on all three surfaces (focus order, labels, contrast, dialog focus trap, reduced motion)

## 5. Ship
- [x] `npm run build` passes
- [x] Vercel deploy (https://qr-restauratn-app.vercel.app)
- [ ] Vercel env: `NEXT_PUBLIC_SITE_URL`, `HOME_TABLE_SLUG` (see `.env.example`)
- [ ] Add the Vercel URL to Supabase Auth redirect/site URLs
- [x] `/dev` launcher removed (2026-11-17)
- [ ] Print QR sheet from the deployed site, scan with a real phone, run full flow
- [x] Seed accounts deleted, owner moved to a real email, `reset_demo` dropped, test guests and orders cleared (2026-11-17)
- [x] Shared `/login`, forgot password + `/reset-password`, change password in owner Settings, owner sign-out (2026-11-17)
- [ ] Supabase Auth: Site URL + redirect URLs = production domain; min password length 8
- [ ] Apply `supabase/migrations/20261118000003_home_table.sql` (home QR fallback to first table; SQL editor)
- [x] Owner dashboard card layout (Reztro feel, Sufra colors) + phone bottom tab bar (2026-11-17)
- [x] Ops dashboards fit-to-screen redesign (2026-11-25): collapsible sidebar, right detail rail, Home bento, Profit chart + margins, Settings sections, staff `?tab=` + failed/empty states. Spec `docs/superpowers/specs/2026-11-25-ops-dashboard-layout-design.md`
- [x] Ops rail leftovers (2026-11-25): Team rail (rate, shifts, remove), undo/cancel in order rail, live visit in tables rail
- [ ] Apply `supabase/migrations/20261118000002_accept_invites_confirmed.sql` (SQL editor; MCP apply was blocked) and keep "Confirm email" on
- [ ] Custom SMTP (e.g. Resend) before inviting staff: built-in email only reaches project team members, ~2/hour
- [x] (Replaced 2026-12-12, invites are emailed now) Team page shows a share link (`/login?invite=<email>`, copy / email / WhatsApp) that opens sign-up with the email filled in
- [ ] Before real guests: home page back to "scan your table" (drop `HOME_TABLE_SLUG`), scheduled cleanup of old anonymous users
- [ ] Optional: Turnstile captcha on anonymous sign-in

- [x] Full review fixes 2026-11-25: `20261125000001_review_fixes.sql` and `20261125000002_margin_report.sql` applied; all SQL tests pass, advisors checked, browser E2E 2026-12-12
- [ ] Supabase Auth: turn on leaked-password protection (advisor warning)

- [x] Full-width Feedback, Team and Settings; waiter call countdown, no staff names for guests, one status card per request; logo beside the text on guest screens (2026-12-13)
- [ ] Apply `supabase/migrations/20261213000001_call_again.sql`, then run `supabase/tests/requests_flow.sql`

- [x] Unslop pass 2026-12-13: status bar instead of donut, panels fit their content, lighter app titles, one icon stroke, one date format, honest margin when costs are missing
- [ ] **Landing promise not true yet:** "Three phones, one order" (`Journey.tsx`) and the FAQ say the table builds one shared order that one person sends. In the app each phone has its own cart and sends its own order; only the bill is shared. Build the shared cart or change the copy before real customers arrive

## 6. Cleanup
- [x] Delete `_legacy/` (2026-11-17)
- [ ] Commit (only when the user asks)
