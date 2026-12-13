# Return loop phase 3: prove it (guests + report)

Date: 2026-12-11. Status: draft for approval.
Parent spec: `docs/superpowers/specs/2026-12-09-guest-return-loop-design.md` (sections 5, 6, 9.3). This doc settles what that spec left open. Where they differ, this doc wins.

## 1. Why

Phases 1 and 2 collect phones, ratings and offers. The owner still cannot answer two questions:

1. **"Is Tably making me money?"** → the **Report**: five numbers per month, next to the pilot baseline.
2. **"Who should I do something about?"** → the **Guests** list: who is new, who comes back, who drifted away, who was unhappy; one tap to their profile and a new offer.

Anas framed it as "their feedback and sales progress". Feedback already has its own page (ratings + Needs a reply queue) and sales has Profit. Phase 3 joins them **per guest** and **per month**.

## 2. Goals, non-goals, anti-goals

**Goals**
- Owner sees every consented guest with type (new / returning / lapsed), visits, last visit, bills, average rating, offers sent/used. Filter, search, open a profile, send an offer.
- Owner sees the five proof metrics for a chosen month, each next to the baseline.

**Non-goals**
- Merging the Feedback page into Guests. Feedback page and its queue stay as they are; Guests only adds a count badge link to it. (Parent spec allowed either.)
- "Slowest dishes by prep time" from the parent's rating-trend row. Cut: no per-dish prep time exists, and it is a kitchen metric, not a return-loop one.
- CSV export, charts beyond one small line, automatic offers, messaging from the app.
- Staff access. Everything here is owner-only.

**Anti-goals**
- A number the owner can't trust (counts that don't match raw rows, double-counted money).
- Report that looks broken during the first month (lapsed empty, return rate incomplete). Show plain "still counting" text instead of 0%.
- Any of this reaching staff or guests.
- Slow page: everything grouped in SQL, no raw row pulls (PostgREST 1000-row cap).

## 3. Definitions (decided)

- **Guest type**: `new` = `visit_count = 1`; `lapsed` = `visit_count >= 2` and `last_visit_at < now() - 30 days`; `returning` = everything else with `visit_count >= 2`.
- **Unhappy guest**: the guest's most recent rating is 1 or 2.
- **Bill of a visit** = `visits.settled_total_fils` (already net of rewards). Unpaid visits count 0 and are excluded from averages.
- **Guest bills** = sum of bills of the visits that guest sat at. A table with two linked guests counts the bill for each guest; this is "bills they were part of", labeled as such, never summed across guests into a revenue figure.
- **Visit is "returning"** when any linked guest at it has `visit_no >= 2`; else "new" when it has a linked guest with `visit_no = 1`; visits with no linked guest are left out of the new-vs-returning split.
- **Month** = calendar month in the restaurant `timezone` (`dayRange` pattern, DST-safe). Default: current month.
- **Baseline** = the first 14 days from the restaurant's first `guests.created_at`. Derived in SQL, no new column, no setting. (Parent spec suggested a stored `loop_started_at`; deriving needs no UI and fits a pilot that starts collecting phones on day 1.) If there are fewer than 14 days of data, baseline shows "still counting".
- **One date per visit** = `visits.opened_at`. "A visit in P" means `opened_at` in P. Offers, discounts and ratings belong to the month of the visit they were used or given at (`used_visit_id` / `visit_id`), never their own timestamp, so numerator and denominator share one date base.
- **Small samples**: any metric cell (period or baseline) built on fewer than 5 guests/visits shows "—" with "not enough data yet", not a number. This covers the near-empty baseline "returning" bill and saved guests. Return rate for the baseline cohort matures 60 days after the window ends (about day 74) and shows "still counting" until then; that is honest, not broken.
- **Who counts**: return rate, saved guests and avg-bill split use consented (linked) guests only. Rating trend and low-rated dishes use **all** ratings (they measure the restaurant, not the guest list).
- **Ratings belong to the rater**: `visit_feedback` is per seat (`visit_id, user_id`); a guest's `avg_rating` / `last_rating` use only rows whose seat links to that guest. "Unhappy" = most recent own rating 1-2, even if a later visit went unrated.
- **Deleted guests** drop out of every metric (privacy request wins). The delete confirm says so in one line.
- **Cutoffs** (`new_week` 7 days, lapsed 30 days) use server `now()`; a few hours of timezone slack is fine for these labels.

## 4. The five metrics (for period P = month, and for the baseline window)

| Metric | Definition |
|---|---|
| Return rate | Guests whose `first_visit_at` falls in P and who have another visit within 60 days of it ÷ guests whose first visit falls in P. If P ended less than 60 days ago, show the value with "still counting". |
| Offer ROI | Gross bill (`settled_total_fils` + that visit's discounts) of visits in P where an offer was used ÷ sum of `discount_fils` given at those visits. Labelled as a plain fact, no causal claim: "Each AED 1 given back came with AED X of bills". Show also "N offers used, X given, Y billed". No used offers = "no offers used yet". |
| Saved guests | Guests who rated 1-2 at a visit in P and had a later visit (any time up to now) ÷ guests who rated 1-2 in P. Show "N of M". |
| Avg bill new vs returning | Mean bill per paid visit in P, split per the "visit is returning" rule. |
| Rating trend | Weekly average rating over P (small line chart, recharts), plus up to 3 dishes that appear most in 1-2 star visits in P. |

Baseline column next to each, plus a small delta (up/down vs baseline). Offer ROI has no baseline (baseline has no offers by design); show "—".

## 5. Data / server

Three owner-only RPCs, `security definer set search_path = ''`, check `private.is_owner(restaurant)` else `FORBIDDEN`, revoke from public/anon, grant to authenticated. Grouped in SQL (`margin_report` pattern). New migration `20261211000001_guest_report.sql`.

- `guest_list(p_restaurant, p_filter text default null, p_search text default null)` → rows: id, name, phone, type, visit_count, first/last visit, bills_fils, avg_rating, last_rating, offers_sent, offers_used, pending_offers. Filters: `new_week` (first visit in last 7 days), `unhappy`, `lapsed`, null = all. Search: case-insensitive name or phone substring. Order: last visit desc. Limit 300 (ponytail ceiling: paginate when a venue passes it).
- `guest_profile(p_guest)` → json: guest fields, visits (date, table, bill, rating, note; newest first, max 50), top 3 dishes by quantity, offers (label, status pending/used/expired, dates, discount).
- `guest_report(p_restaurant, p_from, p_to)` → json with the five metrics for [from, to) and for the baseline window, plus `baseline_from`/`baseline_to` and flags `return_incomplete`, `baseline_incomplete`.

No new tables or columns. Indexes only if `EXPLAIN` on test data asks for them.

## 6. Owner UI

- New nav page **Guests** (`?page=guests`, `Users` icon, group "main", after Feedback). Bottom nav: inside the More sheet (no new tab).
- Two views by `?view=`: **People** (default) and **Report**. Segmented control at the top.
- **People**: filter chips (All, New this week, Unhappy, Lapsed) + search, dense table (name, type badge, visits, last visit, bills, rating, offers). "Needs a reply: N" link to the Feedback page when N > 0. Row click → profile in the right rail (`?sel=<guest id>`, `ResponsiveSheet rail`), as Feedback does.
- **Profile rail**: name, phone (tap to WhatsApp via existing `waLink`), type, first/last visit; visit timeline; top dishes; offers with status; **New offer** opens the existing offer form from `ReplyQueue` (extract it to its own component, reuse, no second copy) with `source_visit_id` null; **Delete guest** (already exists in ReplyQueue, reuse).
- **Report**: month picker (prev/next arrows + label), five stat cards with baseline + delta, rating line chart, low-rated dishes list. Fit-to-screen at 1280x800.
- Empty states: no guests yet → one line pointing at the phone step on the welcome screen. Lapsed empty in the first month → "Lapsed guests show up after 30 days."
- EN + AR for every string, logical CSS, owner density (40px), light/dark, `design.md`. Money via `useVenue().money`, dates in restaurant tz.

## 7. Verification

- DB test `supabase/tests/guest_report.sql`: owner of A gets A's numbers, owner of B and staff of A get `FORBIDDEN`; type rules (new/returning/lapsed) on crafted dates; return rate counts a 59-day return and not a 61-day one; saved guests counts only a later visit; avg bill split; a two-guest table isn't double-counted in the avg bill; offer ROI matches hand-computed numbers; baseline window = first 14 days. Fake phones only.
- `lib` unit test for any client-side math (delta formatting, month range) if it isn't trivial.
- `npm run typecheck`, `npm run lint`, `npm test`.
- Browser: Guests page People + Report, profile rail, new offer from profile, at 1280x800 and 390x844, light + dark, EN + AR.

## 8. Left to the builder

Exact SQL shape, component split, card layout, chart styling (follow the `dataviz` skill), copy wording.
