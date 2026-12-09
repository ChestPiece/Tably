# Guest return loop: how Tably grows a restaurant's sales

Date: 2026-12-09. Status: draft for approval. Sold internationally (not UAE-only): privacy defaults follow the strictest common rule (GDPR-style consent).
Source: brainstorm with Anas (plan `~/.claude/plans/i-want-you-to-precious-iverson-*.md`).

## 1. Why

The pitch to a restaurant is "I will increase your sales." When the owner asks "how?", the answer is a process, not a screen:

> Most of your guests come once and never come back. Tably shows you who's new and who's a regular. It catches unhappy guests before they leave and gives you one tap to bring each one back. Every month you see exactly how much money came back.

Sales = **guests × visits per guest × bill per visit**. Every feature in this spec must name the lever it moves.

| Lever | What moves it | State |
|---|---|---|
| Visits per guest (main) | New/returning recognition, fix at the table, personal offer from the owner, offer shown on the next scan | New (this spec) |
| Bill per visit | Menu psychology (popular, pairings, add-ons, usual); offers that add a course or need a minimum spend | Built + offer rules new |
| New guests | Google review link for raters | Built |
| Win back lapsed guests | "Not seen in 30+ days" list, owner messages them | New |
| Tables per night | QR ordering, prep timing | Built |

## 2. Goals, non-goals, anti-goals

**Goals**
- Recognise a guest across visits by phone number, per restaurant.
- Highlight **new** guests to staff so the first impression is managed.
- Collect a rating **at bill time, while the guest is still seated**, and alert staff on a bad one.
- Give the owner a queue of rated visits and a one-tap way to send a personal offer from their own WhatsApp.
- Show a pending offer to the guest and to staff on the next visit, and record its use and value.
- Give the owner a guests dashboard (people, visits, spend) and a monthly proof report.

**Non-goals (this round)**
- WhatsApp Business API, SMS, email sending, OTP verification. The owner sends messages by hand.
- Automatic offer rules. The owner decides every offer by hand.
- Cross-restaurant guest identity, loyalty points, stamps, tiers.
- Pricing / billing of Tably itself.

**Anti-goals (failure even if it works)**
- Ordering gets slower or harder because of the phone step. Phone stays optional and skippable in one tap.
- A guest can type someone else's number and see their name, history or offer.
- The owner gets a queue so long they stop using it.
- Staff see spend totals, costs or profit (existing rule: staff see bill totals only).
- Messages read like marketing blasts instead of a person writing.

## 3. The process

1. **Scan + identify.** Guest scans the table QR. The welcome screen asks for an optional phone number ("Add your number and the restaurant can reward you"). Name stays optional (already exists), email optional. One consent tick: "Remember me and let the restaurant message me with rewards". **No tick = the phone is not stored** and the guest stays anonymous for this visit (no recognition, no offers).
2. **Recognise.** The server looks up `(restaurant, phone)`. No match creates a guest record (new). A match links the visit to the existing guest (returning).
3. **Highlight.** The staff board shows on the table/order: **NEW** badge for first visits; for returning guests: name, "visit 4", and "Reward: free dessert" if an offer is pending.
4. **Order.** Unchanged.
5. **Rate at bill time.** (A late rating through the existing closed-visit path skips the staff alert and goes straight to the owner queue.)
    When a guest requests the bill (`request_bill`), the guest screen asks for stars + optional note before or alongside the bill flow. Skippable.
6. **Bad rating (1-2 stars).** Creates an `unhappy` service request on the staff board ("Table 7: 2 stars, 'burger cold'"). Staff/manager go to the table. Acknowledge/resolve like other requests.
7. **Owner queue.** Every rated visit with a known guest lands in "Needs a reply", worst rating first. Owner picks: send offer / just thank / dismiss.
8. **Send offer.** Owner picks a preset (below), edits value, expiry (default 30 days). The app saves the offer and shows **Message on WhatsApp**: a `https://wa.me/<phone>?text=<prefilled>` link that opens the owner's own WhatsApp with text signed with the owner's name. The app marks the offer `sent` when the button is tapped (best effort; the owner can also mark it sent by hand).
9. **Next visit.** Guest enters the phone. Guest screen shows a **generic** card only: "You have a reward waiting. Ask your waiter." No offer label, no name, no history (see Security). Only staff see what the reward is. Board shows the reward on that table.
10. **Redeem.** When settling the bill, staff see pending offers for guests at that visit and tick "Apply". They record the discount value in minor units (prefilled for percent/fixed offers from the bill total). The server caps it: percent of the bill total, the fixed amount, or `min_spend` only when the bill meets the threshold; `free_item` capped at that item's current price. The discount reduces the charged total, so `settled_total_fils` is **net**, and `discount_fils` is stored on the offer. Offer becomes `used`, linked to the visit.
11. **Win-back.** Dashboard filter "Lapsed": guests with 2+ visits and no visit in 30+ days. Owner sends an offer the same way.

### Offer presets
| Kind | Example | Value stored |
|---|---|---|
| `percent` | 15% off next visit | percent (1-100) |
| `fixed` | 50 AED off | minor units |
| `free_item` | Free dessert | menu item id (optional) + label |
| `min_spend` | 50 AED off a bill over 200 | discount + threshold, minor units |

Every offer: single use, `expires_at` (default now + 30 days), optional personal note. One guest can hold several pending offers; staff apply them one at a time.

## 4. Data (direction, builder finalises)

- Existing: `visits` (one table sitting) and `visit_guests` (one anonymous Supabase user at a visit, with `display_name`). The anonymous user stays the session identity; `guests` is the cross-visit person.
- `guests`: `id`, `restaurant_id`, `phone` (normalised E.164 text), `name`, `email`, `consent_at` (always set; no consent means no row), `first_visit_at`, `last_visit_at`, `visit_count`, `created_at`. Unique `(restaurant_id, phone)`. Owner reads; staff read only `name`, `visit_count`, and whether `visit_count = 1` (through a view or RPC, not the raw table); guests never read.
- `visit_guests.guest_id`: nullable, composite FK `(guest_id, restaurant_id)` per tenant rule. Visit counts update when a visit first links a guest (one count per visit, not per scan).
- `offers`: `id`, `restaurant_id`, `guest_id`, `source_visit_id` (nullable for win-back), `kind`, `percent`, `amount_fils`, `min_spend_fils`, `item_id` (nullable), `label`, `note`, `expires_at`, `sent_at`, `used_at`, `used_visit_id`, `discount_fils` (actual value given), `created_by`, `created_at`. Owner full CRUD through RLS; staff read pending offers for open visits and redeem only through an RPC.
- `visit_feedback`: add `handled_at`, `handled_action` (`offer`/`thanked`/`dismissed`) for the queue. `leave_feedback` must also accept an **open** visit after `bill_requested_at` (today: only closed within 24 h). Keep the closed-visit path.
- `service_requests.kind`: add `unhappy` (created by `leave_feedback` when rating <= 2 on an open visit). Reuses the board's realtime and ack/resolve flow.
- New RPCs (guest): `link_guest(p_visit, p_phone, p_name, p_email, p_opt_in)` returns `{is_new, has_reward}` only. Staff: `redeem_offer(p_offer, p_visit, p_discount_fils)`. Owner reports: `guest_report(from, to)` grouped in SQL (PostgREST 1000-row cap rule, like `margin_report`).

## 5. Owner dashboard

- **Guests** page (`/admin?page=guests`): list with type (new / returning / lapsed), visits, last visit (restaurant tz), total spend, average rating, offers sent/used. Filters: new this week, unhappy, lapsed. Search by name/phone.
- **Guest profile** in the right rail (`?sel=`): visit timeline with bill and rating + note, top dishes, offers with status. Button: New offer.
- **Needs a reply** queue: on owner home and the guests page, count badge. Merges into or replaces the current `FeedbackPage`.
- **Report**: five metrics below, month picker, compared with the baseline.

## 6. Proof metrics

| Metric | Definition | Source |
|---|---|---|
| Return rate | Guests (with phone) whose first visit was in the period and who came back within 60 days ÷ those guests | `guests`, `visit_guests` |
| Offer ROI | Settled total of visits where an offer was used ÷ sum of `discount_fils` | `offers`, `visits.settled_total_fils` |
| Saved guests | Guests who rated 1-2 and visited again afterwards | `visit_feedback`, visits |
| Avg bill: new vs returning | Mean settled total per visit, split by guest's visit number (1 vs 2+) | visits |
| Rating trend | Weekly average rating; slowest dishes by prep time; dishes in low-rated visits | feedback, orders |

**Baseline.** A pilot runs 2 weeks collecting phones and ratings with no offers. The report shows the pilot's baseline next to each later month. Builder's call: store the restaurant's `loop_started_at` date to mark the end of the baseline.

## 7. Security and privacy

- Phone is a **self-claimed** identifier (no OTP). Typing a number must never reveal the guest's name, history or offer details. `link_guest` returns only `is_new` and `has_reward`. Staff check the person at redemption (name on the board, the waiter knows the guest).
- Rate-limit `link_guest` per anonymous user per visit (for example 3 different phones), plus a per-restaurant cap on new links per hour. Anonymous users are cheap to create, so this is a weak limit, accepted for the pilot because the reply reveals almost nothing.
- A `guests` row exists only with consent (`consent_at`). Show the consent text in EN + AR. "Forget me" on the guest device clears the local phone; a guest can ask the restaurant to delete their record (owner delete button).
- Phone, email, spend: owner only. Staff get name + visit count + new flag + pending reward label.
- The repo is public: no real phone numbers in seeds or tests.

## 8. UI rules (existing, apply here)

EN + AR for every guest string and the prefilled WhatsApp text. Logical CSS. Guest light/mobile/48px; staff dark/48px; owner dense/40px, ops shell (rail, URL state). Clocks in restaurant tz. Money in minor units with `useVenue().money`. Follow `design.md`.

## 9. Phases

1. **Recognise + rate:** consent + phone on welcome, `guests` + `link_guest`, NEW / returning badge on the board, rating at bill time, `unhappy` alert.
2. **Offers:** owner "Needs a reply" queue, offer presets, `wa.me` link, generic reward card, board reward badge, `redeem_offer` at settle.
3. **Prove it:** Guests page + profile, lapsed filter, `guest_report` with the five metrics and baseline.

Each phase ships on its own. "Lapsed" stays empty for the first month of a pilot; that is expected.

## 10. Left to the builder

Phone normalisation approach (default country from the restaurant, minimal dependency), exact placement of the phone prompt and the rating step in the guest flow, the `wa.me` text template wording (owner-editable later is a nice-to-have, not required), how the queue merges with `FeedbackPage`, chart choices in the report, migration split.

## 11. Verification

- DB tests (`supabase/tests/`): link new vs returning, visit count once per visit, probe rate limit, `link_guest` leaks nothing and stores nothing without consent, discount caps per offer kind, staff can't read phone/spend, guest can't read offers, `redeem_offer` single-use and expiry, `unhappy` request on rating <= 2, rating on an open visit after bill request.
- `lib` unit tests for phone normalisation and the `wa.me` link builder.
- Manual walk on production with two test phones: new badge, bad rating alert, owner offer via WhatsApp link, second visit (returning + reward card + board badge), redeem, report counts match raw rows.
