# Return Loop Phase 1 (Recognise + Rate) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Guests can leave a phone (with consent) so the restaurant recognises them across visits; staff see NEW / "Visit N" on orders; guests rate at bill time and a 1-2 star rating alerts the board.

**Architecture:** A per-restaurant `guests` table keyed by normalised phone, linked from `visit_guests.guest_id` by a guest RPC `link_guest` that returns only `{is_new, has_reward}`. A BEFORE INSERT trigger snapshots the visit number onto `orders` (staff already read orders, so no new staff read path). `leave_feedback` accepts an open visit once the bill is requested; a rating <= 2 opens an `unhappy` service request, which the board's existing realtime request tray shows.

**Tech Stack:** Next.js 16, React 19, Supabase (Postgres RPCs, RLS, realtime), Tailwind v4, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-09-guest-return-loop-design.md` (Phase 1 only).

## Global Constraints

- Read `CLAUDE.md` and `design.md` first. Skills: `supabase:supabase` + `supabase:supabase-postgres-best-practices` (Tasks 2-3), `superpowers:test-driven-development` (all), `form-design` + `ux-writing` (Task 4), `karpathy-guidelines` + `ponytail` (all).
- No consent tick = no phone stored, no `guests` row.
- `link_guest` returns only `is_new` and `has_reward`. Never name, visit count, or offer detail to the guest.
- Staff never read `guests` (phone, email). Staff learn only `orders.guest_visit_no`.
- Every guest and staff string has EN + AR in `lib/i18n.tsx`. Logical CSS only. Guest controls 48px.
- RPCs: `security definer set search_path = ''`, revoke from `public, anon`, grant to `authenticated`.
- Every new table: RLS on, `restaurant_id`, tenant composite FKs like `20261128000004_tenant_fks.sql`.
- DB tests use the `supabase/tests/feedback.sql` pattern: one `do $$` block, ends with `raise exception 'ALL_TESTS_PASSED'`.
- No real phone numbers in tests or seeds (use `+15550000001`-style).
- Commit on `dev` (create from `main` if missing); git needs `-c safe.directory=*`. Merge to `main` and push only when Anas says.

## Review Focus

1. Phone typed with spaces, dashes, brackets or a `00` prefix: normalises to the same `+digits` as the clean form (test in Task 1).
2. Two devices of one guest (same phone) at one table: `visit_count` rises once for that visit, both rows get the same `visit_no` (test in Task 2).
3. A guest re-submits the phone in the same visit (rescan): no second count, same answer (test in Task 2).
4. A guest re-rates 1 then 2 at bill time: one open `unhappy` request, rating updated, not two chips (test in Task 3).
5. A guest without a phone rates 1 star: the alert still fires, because the alert needs no identity (test in Task 3).

---

### Task 1: Phone normalisation helper

**Files:**
- Create: `lib/phone.ts`
- Test: `lib/phone.test.ts`

**Interfaces:**
- Produces: `normalizePhone(raw: string): string | null`. Returns `+` and 8-15 digits, or `null`. The guest must type the country code (placeholder shows `+971 50 123 4567`); no country library.

- [ ] **Step 1: Write the failing tests** in `lib/phone.test.ts` (node:test + assert, same style as `lib/memory.test.ts`):
  - `normalizePhone("+971 50-123 4567") === "+971501234567"`
  - `normalizePhone("00971 (50) 1234567") === "+971501234567"`
  - `normalizePhone("0501234567") === null` (no country code)
  - `normalizePhone("+12") === null`, `normalizePhone("+1234567890123456") === null` (16 digits)
  - `normalizePhone("+0501234567") === null` (country code can't start with 0)
  - `normalizePhone("abc") === null`, `normalizePhone("") === null`
- [ ] **Step 2: Run** `npm.cmd test`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement.** Strip `[\s\-().]`, turn a leading `00` into `+`, then match `/^\+[1-9]\d{7,14}$/`.
- [ ] **Step 4: Run** `npm.cmd test`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(guests): phone normalisation helper`.

### Task 2: Guests table, `link_guest`, visit number on orders

**Files:**
- Create: `supabase/migrations/20261209000001_guests.sql`
- Test: `supabase/tests/guests.sql`

**Interfaces:**
- Produces (DB):
  - `public.guests(id uuid pk, restaurant_id uuid not null, phone text not null check (phone ~ '^\+[1-9][0-9]{7,14}$'), name text check (length <= 40), email text check (length <= 200), consent_at timestamptz not null default now(), first_visit_at timestamptz not null default now(), last_visit_at timestamptz not null default now(), visit_count int not null default 0, created_at timestamptz not null default now(), unique (restaurant_id, phone), unique (id, restaurant_id))`. RLS: owner select/update/delete via `private.is_owner(restaurant_id)`. No staff or guest policy. Revoke all from anon, authenticated; grant select, update, delete to authenticated.
  - `visit_guests` add `guest_id uuid`, `visit_no int`, `phone_tries smallint not null default 0`; composite FK `(guest_id, restaurant_id) references guests (id, restaurant_id) on delete set null (guest_id)`. Index on `guest_id`.
  - `orders` add `guest_visit_no int` (null = anonymous). BEFORE INSERT trigger `private.snapshot_visit_no()` copies `visit_guests.visit_no` from `new.guest_id`.
  - `public.link_guest(p_visit uuid, p_phone text, p_name text default null, p_email text default null, p_consent boolean default false) returns json`, returning `{"is_new": bool, "has_reward": false}`. `has_reward` stays false until Phase 2.
- Errors: `CONSENT_REQUIRED` (p_consent not true), `INVALID_PHONE` (fails the check regex; the client normalises first with `normalizePhone`), `TOO_MANY_TRIES` (4th different phone on one `visit_guests` row), `RATE_LIMITED` (more than 60 new `guests` rows for the restaurant in the last hour), plus the existing `private.guest_in(p_visit)` errors.

Logic for `link_guest`:
1. `g := private.guest_in(p_visit)` and lock it `for update`.
2. If `g.guest_id` is set and its phone equals `p_phone`, return the same answer (no count).
3. Otherwise bump `phone_tries`; raise `TOO_MANY_TRIES` when it is already 3.
4. Upsert `guests` on `(restaurant_id, phone)`; set name/email only when given (`coalesce`). The rate check runs only on insert.
5. If no other `visit_guests` row of this visit already has this `guest_id`: `visit_count += 1, last_visit_at = now()`. `visit_no := visit_count`. Else reuse that row's `visit_no`.
6. Update `g` with `guest_id, visit_no`. Update `orders.guest_visit_no` for this guest's orders already placed in the visit. Return `is_new = (visit_no = 1)`.

- [ ] **Step 1: Write `supabase/tests/guests.sql`** with these asserts (setup like `feedback.sql`, restaurant `gtest01`, table `gtest01t`, anonymous users g1, g2, g3, owner `boss`, staff `cook`):
  - `link_guest(visit, '+15550000001', 'Ada', null, false)` raises `CONSENT_REQUIRED`, and `guests` has 0 rows for the restaurant.
  - First link for g1 returns `{"is_new":true,"has_reward":false}`, and `guests.visit_count = 1`.
  - g1 calls again with the same phone: same answer, `visit_count` still 1, `phone_tries` still 1.
  - g2 at the same visit links the same phone: `visit_count` still 1, and g2's `visit_no = 1`.
  - After closing the visit, g3 joins a new visit and links `+15550000001`: `is_new = false`, `visit_no = 2`, `visit_count = 2`.
  - g1 places an order after linking: `orders.guest_visit_no = 1`. An order from an unlinked guest: `guest_visit_no is null`.
  - 4 different phones from one guest: the 4th raises `TOO_MANY_TRIES`.
  - As `cook` (staff): `select count(*) from guests` returns 0 rows (RLS). As `boss` (owner): returns the rows.
  - As g1: `select count(*) from guests` returns 0.
  - `'0501234567'` raises `INVALID_PHONE`.
  - The returned json has exactly the keys `is_new` and `has_reward`.
- [ ] **Step 2: Run the test** with Supabase MCP `execute_sql` (file content). Expected: fails (function does not exist).
- [ ] **Step 3: Write the migration** to the interfaces above. Apply it with Supabase MCP `apply_migration` (name `guests`). If MCP declines, give Anas the SQL to run in the dashboard.
- [ ] **Step 4: Run `guests.sql` again**, then `feedback.sql` and `ordering_flow.sql`. Expected: each ends `ALL_TESTS_PASSED`. Run `get_advisors` (security). Expected: no new warnings.
- [ ] **Step 5: Commit** `feat(guests): guests table, link_guest, visit number on orders`.

### Task 3: Rate at bill time + unhappy alert

**Files:**
- Create: `supabase/migrations/20261209000002_rate_at_bill.sql`
- Test: `supabase/tests/rate_at_bill.sql`
- Modify: `lib/types.ts:38-39` (`ServiceRequest.kind` adds `"unhappy"`, add `rating: number | null`)

**Interfaces:**
- Produces (DB): `service_requests.kind` check becomes `('waiter','bill','unhappy')`; `service_requests` adds `rating smallint`. `leave_feedback(p_visit, p_rating, p_note)` keeps its signature. It accepts a visit that is closed within 24 h (as today) **or** open with `bill_requested_at is not null`. On an open visit with `p_rating <= 2` it upserts an open `unhappy` request (the same `on conflict (visit_id, kind) where resolved_at is null` as `private.open_request`) with `rating = p_rating`. On an open visit with `p_rating >= 3` it resolves any open `unhappy` request of that visit (the guest changed their mind). A closed visit never creates a request.
- `ServiceRequest` type: `kind: "waiter" | "bill" | "unhappy"; rating: number | null`.

- [ ] **Step 1: Write `supabase/tests/rate_at_bill.sql`**:
  - Open visit without a bill request: `leave_feedback(visit, 5, null)` raises `FORBIDDEN` (as today).
  - After `request_bill(null, visit)`: rating 4 succeeds, a `visit_feedback` row exists, and there are 0 `unhappy` requests.
  - Rating 1 with note 'cold': exactly 1 open `unhappy` request with `rating = 1`, `table_number = 1`, `guest_name = 'Ada'`.
  - Re-rate 2: still exactly 1 open `unhappy` request, now `rating = 2`.
  - Re-rate 5: the `unhappy` request is resolved (`resolved_at is not null`).
  - A guest who never linked a phone rates 1: the request is created (needs no phone).
  - Closed visit rated 1 (existing 24 h path): no new `unhappy` request.
  - The staff member can select the `unhappy` request (existing "staff or own visit" policy).
- [ ] **Step 2: Run it** with `execute_sql`. Expected: fails at the first post-bill rating with `FORBIDDEN`.
- [ ] **Step 3: Write and apply the migration** (`create or replace function public.leave_feedback`, keep the note rule from `20261128000006_feedback_keep_note.sql`). Apply with `apply_migration` (name `rate_at_bill`).
- [ ] **Step 4: Run** `rate_at_bill.sql`, `feedback.sql`, `requests_flow.sql`. Expected: all `ALL_TESTS_PASSED`. Run `npm.cmd run typecheck`. Expected: clean.
- [ ] **Step 5: Commit** `feat(feedback): rate at bill time, unhappy alert`.

### Task 4: Guest UI (phone + consent on welcome, stars at bill)

**Files:**
- Modify: `components/guest/Welcome.tsx` (join form; extract the star row from `ClosedVisit` into exported `StarRating({ value, onRate, size })`)
- Modify: `components/guest/GuestApp.tsx:220-239` (`join`)
- Modify: `components/guest/TableView.tsx` (stars after `billAsked`)
- Modify: `lib/memory.ts` (+ test) for remembered phone; `lib/i18n.tsx` keys

**Interfaces:**
- Consumes: `normalizePhone` (Task 1), `link_guest` (Task 2), `leave_feedback` on an open visit (Task 3).
- Produces: `onJoin(name: string, pin: string, phone: string, consent: boolean)`. `lib/memory.ts` exports `loadPhone(): string`, `savePhone(p: string)`; key `cb-phone`. The existing "Forget me" clears it with `cb-name`.

Behaviour:
- Welcome form: the optional phone field (`type="tel"`, `autocomplete="tel"`, `inputMode="tel"`, placeholder `+971 50 123 4567`) is under the name. One checkbox appears only when the phone is non-empty. The Join button is not blocked by an empty phone. A typed phone without the tick, or a phone that `normalizePhone` rejects, shows an inline message and blocks Join until the guest fixes it or clears the phone.
- `join`: after `join_table` succeeds and the phone + tick are present, call `link_guest`. On success `savePhone`. Any `link_guest` error is a toast (`phoneFailed`), never a blocked join: ordering wins.
- TableView: once `billAsked`, show a card "How was everything?" with `StarRating`. A tap calls `leave_feedback(visit, n, null)`, then an optional note field + Send (same as `ClosedVisit`). After a rating, the thank-you line shows. `ClosedVisit` uses the same component, so a guest who rated at the table sees their stars on the closed screen (`guest_session.rating` already returns it).

i18n keys (EN / AR):
- `phoneLabel`: "Phone (optional)" / "رقم الهاتف (اختياري)"
- `phoneHint`: "Add your number and the restaurant can reward you." / "أضف رقمك ليكافئك المطعم."
- `phoneConsent`: "Remember me and let the restaurant message me with rewards." / "تذكّرني واسمح للمطعم بمراسلتي بالمكافآت."
- `phoneNeedsConsent`: "Tick the box to save your number, or clear it." / "ضع علامة لحفظ رقمك، أو امسحه."
- `phoneInvalid`: "Add your country code, like +971." / "أضف رمز الدولة، مثل ‎+971."
- `phoneFailed`: "Couldn't save your number. You can still order." / "تعذّر حفظ رقمك. يمكنك الطلب على أي حال."
- `rateAtBill`: "How was everything?" / "كيف كانت تجربتك؟"

- [ ] **Step 1: Write the failing test** in `lib/memory.test.ts`: `savePhone("+15550000001"); loadPhone() === "+15550000001"`; "Forget me" (`forgetMe` or the current clear function) empties it.
- [ ] **Step 2: Run** `npm.cmd test`. Expected: FAIL.
- [ ] **Step 3: Implement** memory, then the Welcome form, `join`, `StarRating` and the TableView card per the behaviour above. Prefill the phone from `loadPhone()`, and the tick as well when a saved phone exists.
- [ ] **Step 4: Run** `npm.cmd test`, `npm.cmd run typecheck`, `npm.cmd run lint`. Expected: clean. Run `npm.cmd run dev`, then at 390x844 in EN and AR: join with a phone + tick, join with no phone, request the bill, rate 1. Check that no layout breaks (`scripts/responsive-check.js`).
- [ ] **Step 5: Commit** `feat(guest): phone with consent on welcome, rate at bill`.

### Task 5: Staff board (NEW / Visit N badge, unhappy chip)

**Files:**
- Modify: `components/staff/OrderCard.tsx:30` (badge next to the guest name)
- Modify: `components/staff/CallsTray.tsx` (`unhappy` chip)
- Modify: `lib/types.ts:29` (`Order.guest_visit_no: number | null`), `lib/i18n.tsx`
- Check: wherever the board selects orders (`StaffBoard.tsx` / `lib/live.ts`) also selects `guest_visit_no`, if it lists columns explicitly

**Interfaces:**
- Consumes: `orders.guest_visit_no` (Task 2), `ServiceRequest.kind === "unhappy"` and `rating` (Task 3).

Behaviour:
- `guest_visit_no === 1`: badge `newGuest` ("New guest" / "ضيف جديد") in the accent/ochre style from `design.md`, so it reads at a glance. `> 1`: muted `visitN` ("Visit {n}" / "الزيارة {n}"). `null`: nothing.
- `unhappy` chip: table label, `unhappyGuest` ("{r}★ unhappy" / "غير راضٍ {r}★"), age, then **On my way**, then **Done** (same actions as a waiter call: `ack` / `done`). It uses the nudged warning colour, so it stands out from waiter calls. It sorts first in the tray. The board chime plays as for other new requests.

- [ ] **Step 1:** If `lib/live.ts` or a pure helper sorts requests, add a test in `lib/live.test.ts`: an `unhappy` request sorts before older waiter/bill requests. If sorting happens inline in a component, move it to `sortRequests(r: ServiceRequest[]): ServiceRequest[]` in `lib/live.ts` and test that.
- [ ] **Step 2: Run** `npm.cmd test`. Expected: FAIL.
- [ ] **Step 3: Implement** the sort, the badge and the chip.
- [ ] **Step 4: Run** `npm.cmd test`, `npm.cmd run typecheck`, `npm.cmd run lint`. Then in the dev server, open two browsers (guest + staff at `/staff`): the NEW badge on the first order, Visit 2 after a second visit with the same phone, and a 1-star rating shows the chip live with no reload. Check dark and light, and EN and AR.
- [ ] **Step 5: Commit** `feat(staff): new-guest badge, unhappy guest alert`.

### Task 6: Docs + end-to-end check

**Files:**
- Modify: `CLAUDE.md` (Data rules: one bullet for guests / `link_guest` / `guest_visit_no` / rate at bill / `unhappy`, with migrations and tests), `docs/TASKS.md` (tick Phase 1, add Phase 2/3 items from the spec)

- [ ] **Step 1:** Update both docs.
- [ ] **Step 2:** Run the full check: `npm.cmd test`, `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run build`, plus every `supabase/tests/*.sql` touched (`guests`, `rate_at_bill`, `feedback`, `requests_flow`, `ordering_flow`). Expected: all clean / `ALL_TESTS_PASSED`.
- [ ] **Step 3:** Commit on `dev`: `docs: return loop phase 1`. Ask Anas before merging to `main` and pushing (production deploys from `main`).
