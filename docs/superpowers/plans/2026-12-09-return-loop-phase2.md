# Return Loop Phase 2 (Offers) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The owner answers rated visits from a "Needs a reply" queue with a personal offer sent from their own WhatsApp; the guest sees a generic reward card on the next scan; staff see the reward on the board and apply it at the bill, and the server caps the discount.

**Architecture:** One `offers` table (owner CRUD through RLS). Guests learn only `has_reward` from `link_guest`. Staff read rewards through `open_rewards()` and redeem through `redeem_offer(...)`; `record_payment` subtracts used discounts so `settled_total_fils` is net. Owner queue is `reply_queue()` (grouped in SQL) inside the existing Feedback page, with the offer form in the right rail. Message text and `wa.me` link come from a pure `lib/offers.ts`.

**Tech Stack:** Next.js 16, React 19, Supabase (RLS, SECURITY DEFINER RPCs with `search_path = ''`), node --test.

**Spec:** `docs/superpowers/specs/2026-12-09-guest-return-loop-design.md` (sections 3 steps 7-10, 4, 7). Phase 1 plan: `docs/superpowers/plans/2026-12-09-return-loop-phase1.md`.

## Global Constraints

- Money = integer minor units (`*_fils`), never floats. Format with `useVenue().money`.
- Every guest string, owner/staff string and the prefilled WhatsApp text has EN + AR (`lib/i18n.tsx`).
- Guest screen shows a **generic** card only: "You have a reward waiting. Ask your waiter." No label, no name, no history.
- Offers: single use, `expires_at` default now + 30 days, optional note. One guest can hold several pending offers.
- Staff never see spend totals beyond bills, phone (except last 4 digits, see Rulings), email, costs or profit.
- No WhatsApp API: only `https://wa.me/<digits>?text=<encoded>` opened by the owner.
- No real phone numbers in tests or seeds (use `+97150000xxxx`-style fakes already used in `guests.sql`).
- DB tests are `do $$` blocks ending `raise exception 'ALL_TESTS_PASSED'`, run with Supabase MCP `execute_sql`; migrations via `apply_migration`, then `get_advisors`.
- Logical CSS, ops shell rules (`?sel=` rail), owner 40px / staff + guest 48px controls, `design.md`.

## Rulings in this plan (phase 2 blockers from `docs/TASKS.md`)

1. **Verification = staff confirm, not OTP.** The spec makes OTP/SMS a non-goal. Staff see the reward with the guest's saved name and the phone's last 4 digits, and ask the guest before tapping Apply. Cost if wrong: a guest who types a stranger's number and lies to the waiter gets one reward.
2. **`forget_guest` = owner delete.** Guests can't delete by a self-claimed phone (anyone could erase a stranger). The owner deletes on request from the queue rail; RLS delete already exists. Offers cascade; `visit_guests.guest_id` is set null (phase 1 FK).
3. **Per-phone rate limit.** A phone already linked to 3 visits in the last 24 h is not linked again; `link_guest` silently returns `{has_reward: false}` (raising would reveal the number is known).
4. **`has_reward` is a one-bit oracle**, accepted by spec section 7, bounded by 3 tries per seat and rule 3.
5. **WhatsApp text is signed with the restaurant name** and is editable in a textarea before sending.
6. `redeem_offer` with `p_discount_fils` null uses the server cap; staff type an amount only for a `free_item` offer without a menu item.

## Review Focus

1. An expired or already-used offer must not show on the board, the guest card or be redeemable (`EXPIRED`, `ALREADY_USED`).
2. Two offers at one visit must never discount below zero: the sum of discounts is capped at the visit total.
3. Redeem after payment must fail (`ALREADY_PAID`), and the settled total must equal gross minus discounts.
4. An owner of restaurant A must not read or redeem restaurant B's offers or queue; staff must not insert offers or read phone numbers.
5. A phone with special characters or a guest without a name must still produce a valid `wa.me` link and readable message.

---

### Task 1: Offers schema, queue columns, `has_reward`, per-phone limit

**Files:**
- Create: `supabase/migrations/20261209000004_offers.sql`
- Test: `supabase/tests/offers.sql`
- Modify: `lib/types.ts` (add `Offer`, `OfferKind`)

**Interfaces:**
- Produces: table `public.offers (id, restaurant_id, guest_id, source_visit_id, kind, percent, amount_fils, min_spend_fils, item_id, label, note, expires_at, sent_at, used_at, used_visit_id, discount_fils, created_by, created_at)`; `kind in ('percent','fixed','free_item','min_spend')`; composite FK `(guest_id, restaurant_id) -> guests(id, restaurant_id) on delete cascade`; `item_id` via composite FK `(item_id, restaurant_id) -> menu_items` on delete set null (item_id) (one FK only, see CLAUDE.md tenant rule). Checks: `percent` 1-100 iff kind percent; `amount_fils > 0` for fixed/min_spend; `min_spend_fils > amount_fils` for min_spend; `label` 1-60 chars; `note` <= 280.
- Produces: `visit_feedback.handled_at timestamptz`, `visit_feedback.handled_action text check in ('offer','thanked','dismissed')`; owner may update only those two columns (column grant + owner policy).
- Produces: `link_guest` returns `{has_reward: boolean}` = guest has an offer with `used_at is null and expires_at > now()`.
- Produces: TS `type OfferKind = "percent" | "fixed" | "free_item" | "min_spend"` and `type Offer` mirroring the columns.

- [ ] **Step 1: Write `supabase/tests/offers.sql`** (pattern: `rate_at_bill.sql`; two restaurants A and B, owner of A, staff of A, two anon guests). Asserts:
  - owner A inserts a percent offer (15) for a guest of A; `expires_at` defaults to about now + 30 days.
  - owner A cannot insert an offer for a guest of B (RLS / FK fails).
  - staff A `select` on `offers` returns 0 rows; staff A insert fails.
  - anon guest `select` on `offers` returns 0 rows.
  - check constraints: percent 0 and 101 fail; min_spend with `min_spend_fils <= amount_fils` fails.
  - `link_guest` for the guest's phone returns `has_reward = true`; after setting `expires_at = now() - interval '1 minute'` a fresh seat gets `false`; after `used_at = now()` also `false`.
  - per-phone limit: link the same phone at 3 different visits, a 4th visit's `link_guest` returns `{has_reward:false}` and leaves that seat's `guest_id` null, `visit_count` stays 3.
  - owner A updates `visit_feedback.handled_action = 'offer'`; owner A update of `rating` fails; staff update of `handled_at` affects 0 rows.
  - owner deletes the guest: its offers are gone, `visit_guests.guest_id` is null.
- [ ] **Step 2: Run it** with MCP `execute_sql`. Expected: fails with `relation "public.offers" does not exist`.
- [ ] **Step 3: Write the migration.** Table + indexes `(restaurant_id, guest_id) where used_at is null`, `(used_visit_id)`; RLS owner select/insert/update/delete with `private.is_owner(restaurant_id)`; `revoke all ... from anon, authenticated; grant select, insert, update, delete ... to authenticated`. `create or replace function public.link_guest` = phase 1 body (`20261209000003`) plus: after finding an existing `gu`, if `(select count(distinct visit_id) from visit_guests where guest_id = gu.id and joined/created in last 24 h and visit_id <> g.visit_id) >= 3` return `{has_reward:false}` without linking; both return points compute `has_reward` from offers. Feedback columns + `grant update (handled_at, handled_action)` + owner update policy.
- [ ] **Step 4: Apply** via `apply_migration`, re-run `offers.sql` and `guests.sql`. Expected: both `ALL_TESTS_PASSED`. Run `get_advisors` (security): no new error-level item.
- [ ] **Step 5: Add types**, run `npm run typecheck`. Expected: clean.
- [ ] **Step 6: Commit** `feat(offers): offers table, reply columns, has_reward, per-phone limit`.

### Task 2: Server redeem, net settle, staff rewards, owner queue

**Files:**
- Create: `supabase/migrations/20261209000005_redeem.sql`
- Test: `supabase/tests/redeem.sql`

**Interfaces:**
- Consumes: `public.offers` (Task 1).
- Produces: `private.offer_cap(o public.offers, p_total int) returns int` = percent: `floor(total * percent / 100)`; fixed: `amount_fils`; min_spend: `amount_fils` if `total >= min_spend_fils` else 0; free_item: current `menu_items.price_fils` of `item_id`, or `total` when `item_id` is null. Result always `least(cap, total)`.
- Produces: `public.redeem_offer(p_offer uuid, p_visit uuid, p_discount_fils int default null) returns int` (the discount given). Staff of the visit's restaurant only (`private.require_role(.., array['staff'])`, owner passes as in other staff RPCs). Locks visit then offer. Errors: `VISIT_CLOSED`, `ALREADY_PAID`, `ALREADY_USED`, `EXPIRED`, `NOT_AT_VISIT` (offer's guest has no `visit_guests` row at this visit), `NO_DISCOUNT` (cap is 0, e.g. min spend not met), `INVALID_DISCOUNT` (`p_discount_fils` < 1). Given = `least(coalesce(p_discount_fils, cap), cap, visit_total - discounts already used at this visit)`. Sets `used_at, used_visit_id, discount_fils`.
- Produces: `public.record_payment` sets `settled_total_fils = visit_total - coalesce(sum(discount_fils) of offers where used_visit_id = v.id, 0)`. Body otherwise unchanged from `20261117000002_staff_role_permissions.sql`.
- Produces: `public.open_rewards() returns table (offer_id uuid, visit_id uuid, guest_name text, phone_last4 text, label text, kind text, item_id uuid, used boolean, discount_fils int)`: staff of the caller's restaurant; offers of guests seated at open visits that are pending-and-unexpired, or used at that visit.
- Produces: `public.reply_queue() returns table (feedback_id uuid, visit_id uuid, guest_id uuid, guest_name text, phone text, visit_count int, rating int, note text, table_number int, created_at timestamptz)`: owner only (`FORBIDDEN` otherwise); feedback in the last 30 days, `handled_at is null`, rater linked to a guest; order by rating asc, created_at desc; limit 50.

- [ ] **Step 1: Write `supabase/tests/redeem.sql`.** One visit, guest linked with a fake phone, an order with a known total (insert lines directly as `ordering_flow.sql`'s pattern does, or via `place_order` with the test's own menu item). Asserts:
  - percent 15 on a 10000 total: `redeem_offer(.., null)` returns 1500; offer `used_at` set.
  - second redeem of same offer: `ALREADY_USED`.
  - expired offer: `EXPIRED`. Offer of a guest not at this visit: `NOT_AT_VISIT`.
  - min_spend 2000 over 20000 on 10000 total: `NO_DISCOUNT`.
  - fixed 9000 after the 1500: given 8500 (sum capped at total).
  - free_item with item price 3000: 3000 even when `p_discount_fils = 5000`; free_item without item and `p_discount_fils = 700`: 700.
  - `record_payment(visit, 'cash')`: `settled_total_fils` = gross minus all discounts; then `redeem_offer` → `ALREADY_PAID`.
  - staff of restaurant B calls `redeem_offer` on A's visit: fails (role error).
  - `open_rewards()` as staff A lists pending offers for seated guests with `phone_last4` = last 4 digits, never the full phone; an anon guest calling it fails.
  - `reply_queue()` as owner A lists a linked 2-star rating before a linked 5-star; an unlinked rater is absent; after `handled_at` set it is gone; staff call fails `FORBIDDEN`.
- [ ] **Step 2: Run it.** Expected: fails with `function public.redeem_offer(...) does not exist`.
- [ ] **Step 3: Write the migration** (all functions `security definer set search_path = ''`; revoke execute from public, anon; grant to authenticated).
- [ ] **Step 4: Apply, re-run** `redeem.sql`, `offers.sql`, `requests_flow.sql`, `costs.sql`. Expected: all `ALL_TESTS_PASSED`. `get_advisors`: no new error-level item.
- [ ] **Step 5: Commit** `feat(offers): redeem_offer with server cap, net settle, open_rewards, reply_queue`.

### Task 3: Offer label, message and WhatsApp link (`lib/offers.ts`)

**Files:**
- Create: `lib/offers.ts`, `lib/offers.test.ts`

**Interfaces:**
- Produces: `offerLabel(o: { kind: OfferKind; percent?: number | null; amount_fils?: number | null; min_spend_fils?: number | null; label?: string | null }, money: (fils: number) => string, lang: "en" | "ar"): string`. EN: `"15% off"`, `"AED 50 off"` (whatever `money` returns), `"AED 50 off a bill over AED 200"`, free_item = `label`. AR equivalents.
- Produces: `offerMessage(p: { lang: "en" | "ar"; guestName: string | null; venue: string; label: string; expires: string; note?: string | null }): string`. EN template: `"Hi {name}, thank you for visiting {venue}. Next time you're here, enjoy {label} on us (until {expires}). Just show this message or tell your waiter.{ note}\n— {venue}"`; with no name: `"Hi, thank you…"`. AR: a natural Arabic version written with `ux-writing`.
- Produces: `waLink(phone: string, text: string): string` = `https://wa.me/` + phone digits only + `?text=` + `encodeURIComponent(text)`.

- [ ] **Step 1: Write tests**: `offerLabel` for each kind in EN with a stub `money = (f) => "AED " + f / 100`; `offerMessage` with and without name and note; `waLink("+971 50 000 0001", "a b&c")` equals `"https://wa.me/971500000001?text=a%20b%26c"`; Arabic text round-trips through `decodeURIComponent`.
- [ ] **Step 2: Run** `npm test`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** (pure functions, no deps).
- [ ] **Step 4: Run** `npm test`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(offers): offer label, message text and wa.me link`.

### Task 4: Owner "Needs a reply" queue with offer form

**Files:**
- Create: `components/admin/ReplyQueue.tsx` (list + rail content)
- Modify: `components/admin/FeedbackPage.tsx` (queue section above the 30-day list), `components/admin/AdminApp.tsx` (pass rail / `sel`; nav badge count from `reply_queue()` length), `lib/i18n.tsx`

**Interfaces:**
- Consumes: `reply_queue()`, `offers` insert/update, `visit_feedback` update, `guests` delete (Tasks 1-2); `offerLabel`, `offerMessage`, `waLink` (Task 3); restaurant `name` and `useVenue().money`, `tz`.
- Produces: UI only.

Behaviour:
- Queue rows: stars, guest name (or "Guest"), "Visit N", table, time (restaurant tz), note. 1-2 star rows flagged like today's `fbLow`. Empty state: "All caught up".
- Selecting a row opens the rail (`?sel=<feedback_id>`, `ResponsiveSheet rail` + `RailSlot` as in other admin pages). Rail: guest name + phone (owner only), offer form (kind radio: percent / fixed / free item / min spend; value fields per kind; free item = label text + optional menu item select; expiry date default +30 days; note <= 280), preview of the message in an editable textarea.
- "Save and open WhatsApp": inserts the offer, sets feedback `handled_at = now(), handled_action = 'offer'`, sets `offers.sent_at = now()`, opens `waLink(phone, text)` in a new tab. "Just thank": opens `waLink` with a thank-you text, sets `handled_action = 'thanked'`. "Dismiss": `handled_action = 'dismissed'`. "Delete guest" (confirm dialog): deletes the `guests` row.
- Form validation on blur, errors under the field (`form-design`). Copy via `ux-writing`.

- [ ] **Step 1:** Run `npm run typecheck && npm run lint` after building. Expected: clean.
- [ ] **Step 2:** Manual check with dev server and Playwright at 1280x800 and 390x844 on a test restaurant: queue lists a seeded linked rating, rail opens, offer saves (row in `offers`), WhatsApp link href is correct, row leaves the queue. No page scroll at 1280x800.
- [ ] **Step 3: Commit** `feat(admin): needs-a-reply queue with offer and WhatsApp link`.

### Task 5: Guest reward card

**Files:**
- Modify: `components/guest/GuestApp.tsx` (keep `has_reward` from the `link_guest` reply), the menu header component it renders (show the card), `lib/i18n.tsx` (`rewardWaiting`: "You have a reward waiting. Ask your waiter." + AR)

**Interfaces:**
- Consumes: `link_guest` reply `{has_reward}` (Task 1).

- [ ] **Step 1:** Card shows once per visit at the top of the menu when `has_reward` is true; dismissible; generic text only. Typecheck + lint clean.
- [ ] **Step 2:** Manual check at 390x844 EN + AR. Expected: card visible, no offer details anywhere in the guest UI or network reply.
- [ ] **Step 3: Commit** `feat(guest): generic reward card on the next visit`.

### Task 6: Staff reward badge and Apply at the bill

**Files:**
- Create: `components/staff/RewardList.tsx`
- Modify: `components/staff/StaffBoard.tsx` (load `open_rewards()` on load, on order INSERT events and on resync; map by `visit_id`), `components/staff/OrderCard.tsx` (small "Reward" badge when the order's visit has a pending reward), `components/staff/CallsTray.tsx` (bill chip lists rewards above the cash/card buttons), `components/staff/TablesView.tsx` (same list beside Pay), `lib/i18n.tsx`

**Interfaces:**
- Consumes: `open_rewards()`, `redeem_offer(p_offer, p_visit, p_discount_fils)` (Task 2).

Behaviour:
- `RewardList` row: label, guest name, "•• 4521", Apply button (48px). Free item without menu item shows an amount input. Apply → `redeem_offer`, toast "Reward applied: −AED 15.00", reload rewards. Used rows show "Applied −X" and the bill total on that chip/table shows net (gross − used discounts).
- Prompt text above Apply: "Check it's {name} (•• 4521) before applying" (staff confirm ruling).
- Errors via existing `errorText` (add `EXPIRED`, `ALREADY_USED`, `NO_DISCOUNT`, `NOT_AT_VISIT`, `INVALID_DISCOUNT` EN + AR).

- [ ] **Step 1:** Typecheck + lint clean; `npm test` passes.
- [ ] **Step 2:** Manual check at 1280x800 dark + light: reward badge on the order card, Apply on the bill chip, paid total is net (check `visits.settled_total_fils` with `execute_sql`).
- [ ] **Step 3: Commit** `feat(staff): reward badge and apply at the bill`.

### Task 7: Docs

**Files:**
- Modify: `CLAUDE.md` (Data rules: one bullet for phase 2 with migrations, RPCs, rulings 1-3, tests), `docs/TASKS.md` (tick phase 2 blocker + phase 2; add "phase 2 live walk")

- [ ] **Step 1:** Run all DB tests touched (`offers.sql`, `redeem.sql`, `guests.sql`, `rate_at_bill.sql`, `requests_flow.sql`, `costs.sql`), `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`. Expected: all pass.
- [ ] **Step 2: Commit** `docs: return loop phase 2`.
