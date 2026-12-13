# Audit report

Date: 2026-12-12. Scope: data safety, invitations, accounts, guest phone and privacy, cost. "Fixed" means the change is in the working tree (and, for database items, applied to the live project). Nothing is deployed yet.

## Confirmed issues

| # | Category | Severity | Issue | Evidence | Cause | Fix |
|---|---|---|---|---|---|---|
| 1 | Data loss | Critical | Deleting a table could erase its visits, orders and sales | Foreign key rules before migration 1 | `on delete cascade` on `visits.table_id` | Visits keep `table_number` and survive. Delete is refused while guests sit there (`TABLE_IN_USE`) |
| 2 | Data loss | Critical | Deleting a staff login erased that person's shifts, so past wages changed. Deleting a guest login erased the guest's seat record and, through it, their orders and sales | Foreign key rules before migration 1 | `on delete cascade` from `auth.users` on `shifts` and `visit_guests`, and from there to `orders` | The login link is cleared, the rows stay. The staff name is stored on the shift at clock-in |
| 3 | Security | High | An owner could attach a cost to another restaurant's dish, or a dish to another restaurant's category | Keys on `item_costs` and `menu_items.category_id` | Foreign key on the id only | Composite keys that include `restaurant_id` |
| 4 | Accounts | High | No safe way to delete an account, hand over or close a restaurant | No such screen or function | Not built | Transfer, close, reopen, delete staff login, delete own login. The last owner of an open restaurant is refused (`LAST_OWNER`) |
| 5 | Invitations | High | Invites were never emailed | No sending code | Link sharing only | `POST /api/invites` sends through Supabase Auth. The share link stays as the fallback |
| 6 | Invitations | Medium | Invite links never expired | No expiry column | Not built | 7 days. Resend makes a new link and the old one stops working |
| 7 | Payments | Medium | A bill could be recorded as paid with no method | `null not in (...)` is null in SQL | Missing null check | `INVALID_METHOD` |
| 8 | Rewards | Medium | A percent reward on a large bill overflowed | Integer maths in `offer_cap` | 32-bit multiplication | Wider arithmetic |
| 9 | Prices | Medium | A dish, option, add-on or cost stopped at PKR 10,000 | Check constraint | Limit chosen for another currency | Same ceiling as hourly rates |
| 10 | Guest sign-in | Medium | A local number (03001234567) was not accepted | `lib/phone.ts` | Only the international form was handled | The country comes from the venue; the prefix is shown and the number is stored as +923001234567 |
| 11 | Privacy | Medium | The privacy page did not match what the app stores | `app/(public)/privacy/page.tsx` | Page not updated with the features | Sections rewritten. A notice with a privacy link replaces the consent checkbox |
| 12 | Cost | Medium | The staff board loaded orders twice at start, and guests polled every 15 s, also in the background | Old `StaffBoard.tsx` and `GuestApp.tsx` | Load on mount and again on subscribe; fixed interval | One load. Guests poll every 60 s, every 5 s after the bill request, never when the page is hidden |
| 13 | Cost | Low | Photos were uploaded at full size | `ItemEditor`, `LogoField` | No resize step | Resize to WebP in the browser (a 269 KB test logo became 124 KB) |
| 14 | Security | Low | Table privileges nobody uses, including TRUNCATE, which ignores RLS | Default grants | Never revoked | Revoked in migration 1 |
| 15 | UI | Low | A venue logo was invisible on the guest welcome screen | Rendered 0x0 in the browser | `VenueMark` wrapper was an inline element | Block element (`components/brand.tsx`) |
| 16 | Tests | Low | Several SQL tests were out of date; `self_serve.sql` was a copy of its migration | Test run | Tests not kept up | Corrected. All 19 files pass |

## Known gaps, not fixed

- `ItemEditor` saves one dish in several separate requests. A failure in the middle leaves a half-saved dish.
- Replaced images are never deleted from storage.
- Leaked-password protection is off in Supabase Auth.
- Anonymous sign-in has no captcha.
- Migration names in the live database differ from the files in the repo.

## Potential issues, not confirmed

- An invited person who ignores the email, then signs up through the share link, may not get the password they typed, because an unconfirmed login already exists. "Forgot password" should recover it. Not tested, because it needs real email.
- Supabase's default email templates return the session in the URL hash. The join page handles that form in unit tests, but no real email has been opened.
- The security advisors list many functions that run with elevated rights. This is the design: guest and staff writes go only through functions that check the caller. Three `private` tables have RLS and no policy, also on purpose.
