# Tably production simulation report — 2026-12-13

Target: production `https://usetably.vercel.app`, venue Elclassico (`elclassico-33ff88`).
Runs: **R1213A** (stages A–E) and **R1213B** (stage F load ramp, 13:21:35–13:28:25 UTC).
Evidence: `sim/out/R1213A/`, `sim/out/R1213B/`, `sim/out/evidence-qr.json` (local, untracked).

## Summary

- One P0 found (every printed QR code was broken). Fixed in code and in the Vercel env, verified on production.
- No data-integrity violations in either run (39 orders in R1213A, 161 in R1213B).
- Latency stayed flat under load: `place_order` p95 470 → 273 → 254 ms across 5 → 10 → 20 guests.
- The first real limit is Supabase Auth's anonymous sign-in rate limit: guest 18 of the run got HTTP 429. One restaurant Wi-Fi = one IP, so this caps how many new guests one venue can seat per hour.

## Bugs

### P0 — Printed QR codes pointed at a dead domain (fixed)

- **Repro:** open `/admin/qr`, decode any card.
- **Expected:** `https://usetably.vercel.app/t/<slug>`.
- **Actual:** `https://qr-restauratn-app.vercel.app//t/<slug>`: the old domain returns 404; the `//` on the new domain returns 308.
- **Evidence:** `sim/out/evidence-qr.json`, `sim/out/qr-paths.json`.
- **Root cause:** Vercel env `NEXT_PUBLIC_SITE_URL` held the old domain with a trailing `/`, and each caller built URLs by string concatenation.
- **Fix:** `lib/site.ts` `siteUrl()` strips trailing slashes; QR sheet, invites, metadata, robots, sitemap and the landing demo QR all use it. Env set to `https://usetably.vercel.app` and redeployed.
- **Verified (R1213B):** production `robots.txt` and `sitemap.xml` (same helper) emit `https://usetably.vercel.app` with no `//`. A card-level re-scan of `/admin/qr` was **not** repeated (needs a signed-in browser).

### P3 — Unknown or closed table slug returned HTTP 200 (fixed)

- **Repro:** `curl -I https://usetably.vercel.app/t/<bogus>`.
- **Expected:** 404. **Actual:** 200 with a "not found" body.
- **Root cause:** `notFound()` ran inside the `loading.tsx` Suspense boundary, after streaming had started, so the status was already 200.
- **Fix:** the check moved to `app/t/[slug]/layout.tsx`, outside the Suspense boundary.
- **Verified (R1213B):** bogus slug, two closed `chestbest` table slugs and one closed `mrchestings` slug all return 404.

### P3 — Welcome "Open the menu" button below the fold (mostly fixed)

- **Repro:** open a table link at 360x640 or 844x390.
- **Expected:** primary button visible without scrolling. **Actual:** below the fold.
- **Evidence:** `sim/out/R1213A/welcome-360x640.png`.
- **Fix:** new `compact:` variant (max-height 760) and a two-column `short:` layout in `Welcome.tsx`. Fits at 390x844, 360x640, 844x390, 1440x900.
- **Open:** still 22 px below the fold at 320x568 for a returning guest.

### P3 — Adding a table takes 1.9–3.5 s (not fixed)

- **Repro:** `/admin` tables, add a table, time until it appears.
- **Expected:** under 300 ms perceived. **Actual:** 1.9–3.5 s.
- **Root cause:** `run()` in `components/admin/AdminApp.tsx` inserts, then calls `router.refresh()`, which reruns the whole `/admin` server page (11 Supabase queries).
- **Fix (planned):** optimistic local table state, no full refresh.

### P2 — Anonymous sign-in limit caps guests per venue (config, open)

- **Repro:** R1213B stage F: 18 anonymous sign-ins from one IP in about 20 s, plus earlier R1213A sign-ins in the same hour.
- **Expected:** every guest at a busy venue can sit down. **Actual:** `429 over_request_rate_limit` on `/auth/v1/signup` at 13:21:58 UTC (1 in the window, from Supabase `auth_logs`).
- **Root cause:** Supabase Auth default limit of 30 anonymous sign-ins per hour per IP. Guests on the venue Wi-Fi share one public IP.
- **Fix:** raise the anonymous sign-in limit in Supabase (Auth > Rate limits), sized to peak covers per hour per venue, and show a clear "try again / switch to mobile data" message when sign-in returns 429. The DB guards (`place_order` 5/min per guest, `link_guest` 60 new guests/hour per venue, PIN lockout) stay as the abuse layer.

## Stage F load results (R1213B)

| Step | Guests (pool) | Orders | Order p50 | Order p95 | Errors |
|---|---|---|---|---|---|
| 1 | 5 (18) | 21 | 245 ms | 470 ms | 0 |
| 2 | 10 (18) | 47 | 216 ms | 273 ms | 1 `RATE_LIMITED` |
| 3 | 20 (18) | 96 | 197 ms | 254 ms | 2 `RATE_LIMITED` |

- Stop rule: the first rate limit hit during seating (guest 18), so steps 2–3 reused 18 sessions. p95 never doubled.
- `RATE_LIMITED` from `place_order` is the per-guest guard (5 orders a minute), triggered because sessions were reused. Expected behaviour.
- Totals: 1144 calls, 0.09% errors, 2.9 req/s. Reads (`visit`, `orders`, `requests`) p95 under 290 ms.
- Guest page `GET /t/<slug>` (Vercel SSR): p50 1.1 s, p95 1.85 s. Slowest call in the run; worth a look.
- Supabase edge logs in the window: 1609 × 200, 3 × 400 (the rate-limited orders), 1 × 429 (sign-in).
- Vercel: no runtime errors, no error or warning logs in the window.

## Integrity (R1213B, read-only)

161 orders (164 sent − 3 rate-limited), 18 guests, 10 visits. 0 duplicate request ids, 0 duplicate order numbers, 0 total mismatches, 0 orders without lines, 0 price mismatches against the menu, 0 visit/table mismatches, 0 orders after close or payment, 0 incoherent status timestamps, 0 missing line costs, 0 duplicate open requests.

All 161 orders and 10 visits are still open on Elclassico (status `received`). They need cleanup before the venue is used for anything real.

## Advisors (2026-12-13)

- **Security:** leaked password protection is off (enable it). 4 `SECURITY DEFINER` RPCs callable by `anon` (`guest_session`, `invite_info`, `menu_signals`, `table_info`) and 42 by `authenticated`: by design, each checks the caller inside. `auth_allow_anonymous_sign_ins` warnings on RLS policies: expected, guests are anonymous users; policies scope by role/visit. 3 `private` tables with RLS and no policies: intended (not exposed).
- **Performance:** 10 composite foreign keys without a covering index, 4 unused indexes, `private.invite_sends` without a primary key. No hot-path issue at this load.

## Readiness

**Verified working**
- Auth and RBAC (24/24 checks), owner/staff split, guests see only their visit.
- Concurrency races (30 checks): idempotent `place_order`, order numbers, revert window.
- Live service: 14 guests + 2 staff bots for 6 minutes, 0 unexpected errors.
- Load to 18 concurrent guests: flat latency, 0 integrity violations.
- QR origin, 404 for unknown/closed tables.

**Verified broken / limited**
- Anonymous sign-in limit stops new guests after ~30 per hour per IP.
- Table add 1.9–3.5 s.
- Welcome button 22 px below the fold at 320x568 (returning guest).

**Not tested**
- More than 18 distinct guests at once (blocked by the sign-in limit from one test IP).
- Real email delivery of invites and password resets.
- QR card re-scan on production after the fix (indirect proof only).
- Real phones on a real venue Wi-Fi.

**Inconclusive**
- Guest page SSR time (p95 1.85 s): from one client location only; needs Vercel function timing.

## Remediation roadmap

1. Raise the Supabase anonymous sign-in limit; add a 429 message on the welcome screen. (P2, config + small UI)
2. Enable leaked password protection in Supabase Auth. (config)
3. Clean up R1213B open orders and visits on Elclassico. (data, needs approval)
4. Table add: optimistic local state instead of `router.refresh()`. (P3)
5. Welcome screen at 320x568: trim the returning-guest block so the button fits. (P3)
6. Profile `/t/<slug>` SSR (1.1 s median). (perf)
7. Add covering indexes for the 10 composite foreign keys; drop unused ones after a longer observation window. (perf, migration)
8. Re-scan `/admin/qr` cards on production with a signed-in browser. (verification)
9. Rotate both test account passwords.

## Follow-up (same day)

- Cleanup done: 161 R1213B orders cancelled ("Simulation cleanup R1213B"), 10 visits closed. No SIM orders, visits or requests left open.
- 429 on guest sign-in now shows "Lots of guests are joining right now. Wait a minute and try again, or switch to mobile data." (`errorText` in `lib/i18n.tsx`).
- Table add: the new table appears from the insert result at once; `router.refresh()` still syncs in the background (`components/admin/AdminApp.tsx`).
- Welcome at 320x568, returning guest: venue mark shrinks below 600 px height; button bottom now 566 of 568 px (dev server check).
- Still for the owner: raise the anonymous sign-in limit, enable leaked password protection, rotate test passwords. Indexes and SSR profiling remain open.
