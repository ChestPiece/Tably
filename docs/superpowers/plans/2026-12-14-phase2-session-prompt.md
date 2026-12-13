# Session prompt: order trust phase 2 (line removal, returns, waste)

Paste everything below the line into a new Claude Code session opened in `Tably/`.

---

Build phase 2 of `docs/superpowers/specs/2026-12-13-order-trust-design.md`: line removal, returns, waste. Phase 1 (confirm at table) is done and live. Read the CLAUDE.md "Confirm at table" rule.

## Token rules (follow strictly)
- Caveman mode in chat. No recaps, no tool-call narration.
- Do not read the whole spec. Read only the "### 2." section: `grep -n "### 2" -A20` on the spec.
- Grep first, then read only the line ranges you need. Never read a migration file whole. Never re-read a file you just edited.
- No subagents, no plan mode, no brainstorming: decisions are already made (below). Skills to invoke, once each: `karpathy-guidelines`, `ponytail`, `supabase:supabase-postgres-best-practices`. Do not invoke the TDD skill; just write the test first.
- Batch independent tool calls in one message. Shell scripts are fine for small multi-file edits.
- Run SQL tests through Supabase MCP `execute_sql` as one `do $$ ... $$` block that ends in `raise exception 'ALL_TESTS_PASSED'`. If a test fails, rerun only a small block that covers the failing part, not the whole file.

## Facts already found (do not re-discover)
- The bill is `private.visit_total(v)` = `sum(orders.total_fils)` over non-cancelled orders (`20261116000001_ordering_schema.sql:540`). `record_payment` / `settle_bill` use it. So a void that lowers `orders.total_fils` by `unit_price_fils * qty` (plus addons, see `lineExtras` in `lib/menu.ts` and the `addons` jsonb on `order_lines`) fixes every bill without touching those functions.
- Cost snapshot: `line_costs.cost_fils` = (dish + option cost) x quantity, written by a trigger in `20261119000002_profit.sql:43`. A return lowers it pro rata. A waste void keeps it, because the restaurant still paid that cost.
- `margin_report` sums `l.quantity` (`20261125000002_margin_report.sql:29`): change it to `quantity - removed_qty`. Also check `menu_stats` and `menu_signals` (`20261128000001_menu_signals.sql`).
- `order_lines.quantity` is `check (quantity between 1 and 20)`. Order statuses: `received, preparing, ready, served, cancelled`. `cancel_order` (`20261117000002_staff_role_permissions.sql:37`) shows the staff-RPC pattern: `private.require_role(rid, array['staff']::public.staff_role[])`, plus a `SETTLED` check on `visits.paid_at`.
- Guest RPCs get the guest with `private.guest_in(p_visit)` (`20261125000001_review_fixes.sql:23`).
- Test pattern: copy the setup of `supabase/tests/confirm_orders.sql`. Gotcha: assign a `place_order(...)` result to a variable before selecting the row, because the same statement cannot see a row it inserts.
- UI files using line quantity: `components/staff/OrderCard.tsx`, `Board.tsx`, `components/guest/TableView.tsx`, `components/admin/OrdersTable.tsx`, `OwnerOrders.tsx`, `lib/stats.ts`. Menu switch goes in `components/admin/MenuAdmin.tsx`. Cancel UI pattern: `components/staff/CancelOrderDialog.tsx`.

## Decisions (made, do not re-ask)
- Guests remove items themselves only while the order is `received`; otherwise `KITCHEN_STARTED`.
- After the kitchen starts, only staff can remove, with a required reason. Staff choose "charge anyway" (writes nothing) or "write off as waste".
- `menu_items.returnable` (owner toggle "Returnable if unopened"). Staff `returned` voids need it (`NOT_RETURNABLE`). A return is not waste.
- Partial quantity allowed (1 of 3). Never after payment (`SETTLED`).
- The owner sees voids per staff member and a waste cost on the profit page.

## Steps
1. Write `supabase/tests/line_voids.sql` first. Cover:
   - guest removes 1 of 2 while `received`
   - guest is refused after `preparing`
   - staff return of a returnable item: bill drops, cost drops
   - staff return of a non-returnable item is refused
   - staff waste: bill drops, cost kept, row logged
   - refusal after payment
   - guest cannot call `void_line`
   - quantity over the remaining quantity is refused
2. Write migration `supabase/migrations/20261214000002_line_voids.sql`:
   - `menu_items.returnable`, `order_lines.removed_qty`
   - `line_voids` table with RLS
   - `remove_line(p_line, p_qty, p_visit)` and `void_line(p_line, p_qty, p_kind, p_reason)`, which update `total_fils` and `line_costs`
   - the `margin_report` quantity fix
   - grants and revokes like phase 1
   - Keep it small: no new abstractions.
3. Stop. Show a 5-line summary and ask before `apply_migration`, because it hits the live DB. Once the user says yes, apply the migration, run the test, run `ordering_flow.sql` and `costs.sql` as regression, then `get_advisors` security (only report new findings).
4. UI:
   - Guest: a remove button on lines while `received` (TableView).
   - Staff: "Remove item" on OrderCard. It opens a dialog like CancelOrderDialog: qty stepper, reason, and Return / Waste / Charge anyway. Return shows only when the item is returnable.
   - Owner: the returnable switch in MenuAdmin, a waste line on ProfitPage, and a voids list.
   - Show removed qty struck through on lines.
5. `npm.cmd run typecheck` and `npx.cmd eslint` on the touched files only. Update the CLAUDE.md data rules with one compact bullet, like phase 1's.
6. Report in under 10 lines. Do not commit unless asked.
