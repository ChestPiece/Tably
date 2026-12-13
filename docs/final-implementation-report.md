# Final implementation report

Date: 2026-12-12. Branch `rebrand/tably-v3`. Nothing is committed, pushed or deployed. The database changes are live.

## What changed
- **Invitations**: the owner invites by email from the Team page. Each invite shows its state (sent, failed, opened, expired) with Resend, Share link and Cancel. Without a secret key the invite is still created and the share link opens.
- **Join page**: an emailed link is used up only when the person presses the button, so mail scanners cannot spend it. Expired, cancelled and used links say so. Existing accounts are sent to sign in.
- **Accounts**: transfer ownership, close and reopen the restaurant, delete a staff login (type the name), delete your own login (type the password).
- **Guest phone**: local numbers work, the prefix is shown, and a short notice replaces the consent checkbox. The privacy page matches what is stored.
- **Cost**: fewer requests on the staff board and guest page, smaller photo uploads, currency suggested from the time zone.
- **Also fixed**: the venue logo was invisible on the guest welcome screen. Unused Arabic code was removed from the listed screens.

## Database changes (all applied to the live project)

| Migration | Adds |
|---|---|
| `20261212000001_data_safety` | Deleting a table or login keeps sales, orders and wages; tenant-safe keys; payment method check |
| `20261212000002_invite_email` | `create_invite`, `finish_invite`, 7-day expiry, send state, limit of 30 invites a day |
| `20261212000003_accounts` | `transfer_ownership`, `delete_staff_account`, `delete_my_account`, `restaurants.closed_at`, `private.deletion_log` |
| `20261212000004_phone_notice` | `link_guest` no longer needs consent; the old argument is ignored |

## Security
- The secret key is read only in `lib/supabase/admin.ts`, which cannot be imported in browser code.
- The invite route runs its database calls as the signed-in owner. The secret key only sends the email. Logs hold error codes, not addresses.
- RLS was not weakened. The rules for deleting and closing are database triggers, so the dashboard and the API meet them too.
- The security advisors show only the items explained in `docs/audit-report.md`.

## Tests

| Check | Result |
|---|---|
| `tsc --noEmit`, `eslint components lib app` | Clean |
| `npm test` | 87 of 87 pass |
| `npm run build` | Passes |
| SQL tests (19 files, after the last migration) | All pass |

Browser test, with a temporary restaurant and temporary logins in the live project, all removed afterwards:

| Flow | Result |
|---|---|
| Guest joins with 03001234567, orders, staff move the order to served | Pass. The order reached the board live |
| Guest asks for the bill, staff record cash, table closes | Pass. The guest page polled 4 times in 21 s after the request and showed "Paid" |
| Delete a table with guests | Refused with a clear message |
| Delete the same table after payment | Allowed. The profit page was identical before and after (sales 95,000, profit 65,000) |
| Invite: bad address, existing account, duplicate, own address, expired, resend | Pass. After a resend the old link stops working |
| Remove a staff member; delete another | Pass. Both lose access at once. Their shifts stay, with the name |
| Transfer ownership | Pass. The old owner lands on the staff board and cannot open `/admin` |
| Close with guests seated; close; reopen | Refused; QR code stops opening the table; QR code works again |
| Delete own account: wrong password, only owner, closed restaurant | Refused; refused; done, and guest phone numbers erased |
| Delete a login with recorded shifts straight from the Auth table | Pass. The shifts stay |
| `scripts/responsive-check.js` on Team, Account, Login, Join, Privacy and Welcome at six sizes (320x568 to 1920x1080) | No sideways overflow. The main button starts below the fold on Team, Account, Login (844x390) and Welcome (844x390); on Team, Login and Welcome scrolling to it was confirmed |

## Cost effect
One order load instead of two when the staff board opens. Guest pages poll once a minute, and not at all when hidden. A test logo went from 269 KB to 124 KB. No paid service and no package was added. The monthly saving was not measured.

## Not tested
- **Real email delivery.** No message has reached an inbox. Only the "email is not set up" path ran.
- The two email templates inside Supabase, and links made by Supabase's default templates.
- Printed QR codes scanned with a real phone.
- The deployed site.

## Known limits
- The five gaps in `docs/audit-report.md`, "Known gaps".
- Staff have no "delete my account" button, because the staff board has no account area. The owner can delete the login.
- Deleting the last owner of a closed restaurant cannot be undone in the app.
- The fallback site address in the code is `https://usetably.vercel.app`. The older address is still in `CLAUDE.md` and `docs/portfolio/tably-project.md`.

## What you must do
1. Put `SUPABASE_SECRET_KEY` in `.env.local` (server only, never with `NEXT_PUBLIC_`). Add it to Vercel when you return to the Vercel side.
2. In the Supabase dashboard, under Authentication:
   - set the SMTP sender and its domain
   - set the Site URL
   - add the redirect URLs `/join/**`, `/login` and `/reset-password` on your domain
   - paste `supabase/templates/invite.html` and `supabase/templates/magic_link.html`; the subject line is in the first line of each file
3. Invite an address you own and open the email. That is the only proof that delivery works.
4. Confirm that `https://usetably.vercel.app` is the right public address.
5. Review and commit. The database is already ahead of the deployed app, so deploy soon.
