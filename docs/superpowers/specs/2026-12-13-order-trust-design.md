# Tably: order trust + loss control (El Clasico feedback)

## Context
Anas pitched Tably to the El Clasico manager. The manager liked it, but raised five blockers. Fixing them is the buying point:
1. They give no perks or discounts.
2. Four people share one QR: who ordered what, who pays what?
3. A photo of the QR lets someone order from home.
4. A guest returns an unopened item (3 drinks, 1 unused).
5. A guest cancels or removes a dish after the kitchen made it, and the restaurant loses money.

Current code: each phone is already its own `visit_guests` row with its own orders (`orders.guest_id`). `join_table` opens a visit on the first scan, and the optional table PIN is fixed. `place_order` rate-limits to 5 per minute. Only staff can cancel (`cancel_order`), only a whole order, and no loss record is kept. Offers exist but are opt-in.

## Decisions (user)
- Remote ordering: waiter confirms at the table. A guest orders, the order shows on the board as "Confirm at table", and the waiter walks over, greets, and taps Confirm. Only then does it reach the kitchen.
- Late cancel: guests remove items only before the kitchen starts. After that only staff can, with a reason. Staff pick "charge anyway" or "write off as waste". Waste shows on the profit page.
- Returns: the owner marks items "returnable if unopened". Staff can take back part of a line (1 of 3) with a reason. The bill updates, and the item does not count as waste.
- Split bill: each guest sees their own subtotal. Staff can settle one person at a time.

## Calls I made (check these)
- Confirmation is per guest. The first order from each new phone waits for a waiter. That guest's later orders go straight to the kitchen. This stops a remote phone from joining a table that is already seated.
- An order that stays unconfirmed for 20 minutes expires (`EXPIRED_UNCONFIRMED`). It never reaches the kitchen.
- Rewards: add `restaurants.rewards_enabled` (default true, so current owners see no change). When it is off, the guest app hides the phone field, the reward card and the rate-for-reward copy. El Clasico turns it off.
- Use a `confirmed_at` column, not a new enum value. `ALTER TYPE ... ADD VALUE` cannot be used in the same transaction, and it would also break `advance_order` and `revert_order`.

## Phases (one migration + test each; apply only after the user OKs it, since it hits the live DB)

### 1. Confirm at table
- Migration `2026121400000x_confirm_orders.sql`:
  - `visit_guests.confirmed_at timestamptz`, `orders.confirmed_at timestamptz`.
  - `place_order`: when the guest is unconfirmed, the order is inserted with `confirmed_at null`. When the guest is confirmed, `confirmed_at = now()`.
  - New `confirm_guest(p_guest)`, staff only. It sets the guest's `confirmed_at` and confirms that guest's open orders.
  - New `reject_guest(p_guest, p_reason)`. It cancels the guest's unconfirmed orders and blocks new orders from that guest (`GUEST_BLOCKED`).
  - Cron, or a check inside `place_order` / board load: expire unconfirmed orders after 20 minutes. Reuse the cron pattern in `20261121000002_cleanup_cron.sql`.
  - `advance_order` refuses unconfirmed orders (`NOT_CONFIRMED`).
- Staff UI: a "Confirm at table" tray, sorted first, in the calls area (`sortRequests` in `lib/live.ts`). It shows the table, guest name and order lines, with Confirm and Reject buttons. The kitchen lanes in `components/staff/Board.tsx` hide unconfirmed orders.
- Guest UI: the tracker shows "Waiter is coming to confirm your order".
- Test: `supabase/tests/confirm_orders.sql`.

### 2. Line removal, returns, waste
- Migration `…_line_voids.sql`:
  - `menu_items.returnable boolean default false`.
  - `order_lines.removed_qty int default 0 check (removed_qty <= quantity)`.
  - `order_lines.billed_qty` generated as `quantity - removed_qty`.
  - `line_voids` table: line_id, restaurant_id, qty, kind (`guest_removed` | `returned` | `waste`), reason, by user, at. RLS: owner reads all, staff read their restaurant's rows.
  - `remove_line(p_line, p_qty, p_visit)` for guests: allowed only while the order is `received`. Otherwise `KITCHEN_STARTED`.
  - `void_line(p_line, p_qty, p_kind, p_reason)` for staff: `returned` needs `menu_items.returnable`, otherwise `NOT_RETURNABLE`. Not allowed after payment (`SETTLED`). Reason is required.
  - "Charge anyway" writes nothing. The line stays billed.
- Replace `unit_price_fils * quantity` with `billed_qty` in every money sum: `record_payment`, `settle_bill`, `margin_report`, `profit_report`, `menu_stats`, and the guest and staff bill UIs. Grep `quantity` under `supabase/migrations` and `components/`.
- The profit page gets a waste line: cost of waste voids, taken from the `line_costs` snapshot. The owner gets a "Voids" list per staff member (who, what, kind, reason) on `/admin?page=…`.
- Menu admin: add a "Returnable if unopened" switch in `MenuAdmin.tsx`.
- Test: `line_voids.sql`.

### 3. Rewards toggle
- `restaurants.rewards_enabled boolean not null default true`. `link_guest` returns `{has_reward:false}` and stores nothing when it is off.
- Settings switch in `SettingsForm.tsx`. The guest app (`GuestApp`, `Welcome.tsx`, `RateVisit`) hides the phone field and reward UI. The staff `RewardList` and the owner offer form hide too.

### 4. Per-person bill
- The builder checks first how `record_payment` / `settle_bill` store payment today, then adds `visit_guests.paid_at` and `settle_guest(p_visit, p_guest, p_method)`. The visit counts as paid once every guest with billed lines has paid. The existing whole-table `settle_bill` still works and marks all guests paid.
- `revert_order` and `void_line` refuse a guest who has paid (`SETTLED`).
- Rewards stay at visit level and come off the share of the guest who owns the offer.
- The guest bill view shows "Your share" plus the table total. The staff bill shows one row per guest with a Settle button.
- Test: `split_bill.sql`.

### 5. Feedback-for-discount abuse
Today feedback never grants a reward by itself. The owner picks who gets an offer in the reply queue (`reply_queue()`, `ReplyQueue.tsx`). `leave_feedback` keeps one row per guest per visit, and `link_guest` skips a phone already on 3 visits in 24 hours. The remaining risk is a guest who rates 1 star on every visit to fish for apology offers. Fixes:
- Feedback counts only on a real visit: one where the guest was confirmed (phase 1) and has billed lines (`billed_qty` > 0). Otherwise `leave_feedback` returns `NOT_ELIGIBLE`. Fake visits from home are impossible after phase 1.
- Offer cooldown: `create offer` refuses a guest who got an offer in the last 30 days (`OFFER_COOLDOWN`). The owner can see this but cannot override it in beta (my call).
- Guest history in `ReplyForm`: visits, average rating, low ratings and offers received in the last 90 days. A "Often complains after offers" flag shows when the guest has 2 or more offers and 3 or more low ratings. The owner decides with the facts in front of them.
- Never auto-send offers. The rule stays: the owner chooses each one.
- With rewards off (phase 3), feedback still works, but nothing in the guest app mentions rewards.
- Test: extend `offers.sql` and `feedback.sql`.

## Files
`supabase/migrations/*` (new), `supabase/tests/*` (new), `components/staff/Board.tsx`, `OrderCard.tsx`, staff bill and calls views, `lib/live.ts`, guest tracker and bill (`GuestApp`, `Welcome.tsx`), `components/admin/MenuAdmin.tsx`, `SettingsForm.tsx`, `ProfitPage.tsx`, `docs/TASKS.md`, `CLAUDE.md` data rules.

## Skills
`supabase:supabase-postgres-best-practices` + `supabase:supabase` for each migration. `superpowers:test-driven-development` (write the pgTAP test first). `karpathy-guidelines` + `ponytail`. `superpowers:verification-before-completion`. Before coding, write a spec at `docs/superpowers/specs/2026-12-13-order-trust-design.md` from this plan.

## Verification
- `execute_sql` runs each new test inside a rolled-back block, then `get_advisors`.
- `npm run typecheck`, `npm run lint`, `npm test`.
- Live E2E through `npm run phone`, with 2 phones at one table:
  - Phone A orders. Kitchen lanes stay empty and the tray shows the order. Confirm. The order reaches the kitchen.
  - Phone B joins the same table. Its first order waits for confirmation.
  - Remove a line while `received`: allowed. After `preparing`: refused.
  - Staff void 1 of 3 returnable drinks. The bill drops by one unit.
  - Staff write off a cooked dish as waste. The profit page shows the waste.
  - Settle phone A only. The visit stays open. Settle B. The visit counts as paid.
- Take phone and desktop shots of the board tray and the bill (CLAUDE.md learned rule).
