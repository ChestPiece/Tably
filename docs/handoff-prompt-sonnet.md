# Handoff prompt: finish the Tably audit work

Paste everything below the line into a new Claude Code session opened in this folder (Sonnet, medium effort).

---

You are finishing an approved audit and fix project on Tably, a QR table-ordering app (Next.js 16, Supabase). Phase A is done. Finish Phases B to E in order. Extend what exists: no rebuild, no new packages, no paid services.

## Read first
1. `CLAUDE.md`: data rules, UI rules and gotchas. They are binding.
2. `docs/implementation-plan.md`: status, and where the work differs from the first plan.
3. `design.md`, before any UI work.
4. `supabase/migrations/20261212000001_data_safety.sql`, `20261212000002_invite_email.sql` and `20261212000003_accounts.sql`, plus the tests `data_safety.sql`, `invites_expiry.sql` and `account_deletion.sql`.

Invoke these skills: `caveman` (chat only; files stay in normal prose), `karpathy-guidelines`, `ponytail`, `supabase:supabase`, `supabase:supabase-postgres-best-practices`, `superpowers:test-driven-development`, `superpowers:verification-before-completion`. Do not spawn subagents.

## Limits
- **Skip everything on Vercel**: no environment variables, deploys, domains or Vercel tools.
- Do not commit or push. Git commands need `-c safe.directory=*`.
- The working tree has the user's own uncommitted changes: `components/landing/**`, `app/(public)/page.tsx`, `next.config.ts`, `package.json`, `package-lock.json`, `public/`, `CLAUDE.md`, and the two untracked files under `docs/superpowers/`. Leave them alone. In `CLAUDE.md`, only add what the last section asks for. `components/landing/demo.ts` is unmodified and may be edited in Phase E.
- The user approved applying migrations 2 and 3, plus the small `link_guest` migration in Phase D, to Supabase project `xyptwnbukercpptbleei`, and creating temporary test accounts that you remove afterwards. Ask before any other database change. If a call is blocked, do not work around it: report it and continue with the rest.
- Never delete or change rows you did not create. Never weaken RLS.
- The GitHub repo is public. Never write keys, passwords or real email addresses into files. Never ask for a key in chat.
- The Supabase secret key is server-only. Never give it a `NEXT_PUBLIC_` name.
- Do not mark anything done without evidence. Say plainly what you could not test.

## Already done, do not repeat
- Migration 1 is applied to the live database and `data_safety.sql` passed. The matching app changes (`TeamAdmin.tsx`, `lib/format.ts`, `lib/i18n.tsx`, `lib/types.ts`) are in the working tree.
- Last results: typecheck clean, 72 of 72 unit tests pass.

Migrations 2 and 3 and their tests are written but have **never been run**. Expect to fix small mistakes.

## How to run SQL tests
There is no local database. Use the Supabase MCP `execute_sql`. Each file in `supabase/tests/` ends by raising `ALL_TESTS_PASSED`, so that error means success and everything rolls back. To test a migration before applying it, send the migration SQL and the test in one `execute_sql` call: the final error rolls back both. Then use `apply_migration` with the same SQL, without the test. If you fix the SQL, update the file in the repo too.

## Step 1: database
1. Test and apply migration 2, then migration 3.
2. Run **every** file in `supabase/tests/`. Only `data_safety.sql` has been run since migration 1. `ordering_flow.sql` needs tables 6 and 7 inserted inside its block. If an old test fails because a rule changed on purpose, update the test. Otherwise fix the cause.
3. Run `get_advisors` (security and performance). Fix only what these migrations introduced.

## Step 2: Phase B, invitation emails
Cause of the bug: the app never sends an invite email. It only inserts a `staff_invites` row. SMTP settings are not the cause.

**`lib/supabase/admin.ts`**: starts with `import "server-only"`. Returns a client built with `SUPABASE_SECRET_KEY` and no persisted session, or `null` when the key is missing. Add the empty variable and a "server only" comment to `.env.example`.

**`app/api/invites/route.ts`** (POST, body `{ email }`):
1. `getStaff()` must return an owner; otherwise 403.
2. Call `create_invite(p_email)` through `serverClient()`, so it runs as the owner. It creates or renews the invite, and raises `INVALID_EMAIL`, `ALREADY_ON_TEAM`, `ON_OTHER_TEAM`, `INVITE_TOO_SOON` or `TOO_MANY_INVITES`. Return these codes to the client.
3. Send with `admin.auth.admin.inviteUserByEmail(email, { redirectTo, data: { invited_to: <restaurant name> } })`. `redirectTo` is `<site>/join/<token>`. The site is `NEXT_PUBLIC_SITE_URL`, or the request origin when that is unset.
4. If the error code is `email_exists`, the person already has an account. Send a sign-in link instead: a plain `createClient` with the publishable key and no persisted session, then `signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: redirectTo } })`.
5. Call `finish_invite(p_token, p_error)` with `null` on success or the error code on failure. Without a secret key, use the code `email_not_configured`.
6. Return the invite plus `{ sent, error }`. A failed email is not a failed invite: the share link still works.
7. Log the event, the result and the error code only. Never log an email address, token or link.

Check the installed `@supabase/supabase-js` and current Supabase docs for exact error codes before relying on them.

**Join page** (`app/(public)/(lang)/join/[token]/page.tsx`):
- The emailed link arrives as `?token_hash=…&type=invite` or `type=email`. Show the form first and call `verifyOtp` only when the person presses the button, because mail scanners open links.
- `type=invite`: ask for name and password, then `verifyOtp`, `updateUser({ password, data: { display_name } })` and `accept_invite`. If the password is refused after the token was verified, let the person retry without verifying again.
- `type=email`: one "Join" button, no password.
- Do not auto-join an already signed-in visitor while an unused emailed token is in the URL. Remove the token from the URL once used, as `reset-password/page.tsx` does.
- If the emailed token is expired or used, say so and fall back to the current sign-up or sign-in form.
- If Supabase's default template was used, the link returns with `#access_token=…&refresh_token=…`. Accept that through `setSession`, then continue as `type=invite` or `type=email`.
- Add an "expired" state: `invite_info` now returns `expired`, and `accept_invite` can return `status: 'expired'`.
- Fix the false "We sent a confirmation link": when `signUp` returns no session and `data.user.identities` is empty, the account already exists. Switch to sign-in, show `accountExists`, and link to `/login` for a forgotten password.

**Login page**: show an error when `resetPasswordForEmail` itself fails. Keep the neutral message otherwise, so nobody can probe for accounts. Make the sign-up message also tell people who already have an account to sign in.

**Team page** (`TeamAdmin.tsx`, and the invite select in `app/admin/page.tsx`): call the route in place of the direct insert. Show sent, failed with a readable reason, opened, and expired, with a Resend button. `send_error = 'pending'` means the result is not known: treat it as not sent. Keep the copy, WhatsApp and QR sharing as a backup. Add readable texts for the new codes to `errors` in `lib/i18n.tsx`. Update the comment that says the app sends no email.

**Templates**: `supabase/templates/invite.html` and `magic_link.html`, plain and in the Tably style. Links: `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=invite` and `…&type=email`. The invite template may show `{{ .Data.invited_to }}`. The user pastes both into the Supabase dashboard.

## Step 3: Phase C, removal and deletion
- **Team page**: keep "Remove from team" (the login stays). Add a separate "Delete account" for staff that calls `delete_staff_account(p_user)`. The owner types the person's name to confirm. Say clearly that the login and email are erased and that orders, shifts and wages stay.
- **Settings, Account**:
  - Transfer ownership to a staff member: `transfer_ownership(p_user)`, then go to `/staff`.
  - Close or reopen the restaurant: update `restaurants.closed_at` through `mutate`. The database refuses with `VISITS_OPEN` while guests are seated. Show when it was closed.
  - Delete my account: re-check the password as `PasswordForm` does, then `delete_my_account()` and sign out. `LAST_OWNER` means: transfer or close first.
- Extend `ConfirmAction` with an optional typed confirmation. Do not create a second dialog component.
- `delete_my_account()` also accepts staff. Add a staff-side button only if the staff screen already has an account area; otherwise mention it in the report.
- Add `closed_at` to the `Restaurant` type, and texts for `LAST_OWNER`, `VISITS_OPEN`, `NOT_FOUND` and the invite codes.

## Step 4: Phase D, phone, consent, privacy, language
- **`lib/phone.ts`** (tests first in `lib/phone.test.ts`): a small country setting with Pakistan as the default. `0300 1234567`, `3001234567`, `923001234567`, `00923001234567` and `+92 300 1234567` all become `+923001234567`. A Pakistani number must be a valid mobile (`+923` and nine digits). A number typed with another `+` or `00` code still works. Do not restrict the country in the database.
- **`components/guest/Welcome.tsx`**: show `+92` as a prefix that disappears when the guest types another code. The field stays optional. Remove the consent checkbox with its state, validation and unused strings. Put one line under the field: the restaurant may message you about rewards, with a link to the privacy page. Do not add another checkbox.
- **`link_guest`**: a new migration that only removes the `CONSENT_REQUIRED` check. Keep `p_consent` as an ignored argument so open phones keep working. Start from the version in `20261209000004_offers.sql`. `consent_at` now records when the notice was shown. Update `guests.sql` and any other test that expects the old error.
- **`app/(public)/privacy/page.tsx`**: add guest phone numbers, names, ratings, rewards and WhatsApp messages, how to ask for deletion, and what stays after an account is deleted. Remove the language-choice line. Describe only what the app really does.
- **Language**: the UI is already English only. Remove leftover dead Arabic code: column labels in `BulkDishes.tsx` and `MenuAdmin.tsx`, `rtl:` classes, and the `"en" | "ar"` type in `TeamAdmin.tsx`. Keep `useLang()`, `tr()` and every `*_ar`, `second_lang` and `vibe` column.

## Step 5: Phase E, cost and cleanup
- **`StaffBoard.tsx`** loads everything on mount and again on `SUBSCRIBED`. Load once, and still load if the Realtime subscription fails. Keep the reload on reconnect and on becoming visible.
- **`GuestApp.tsx`**: poll every 60 s, every 5 s once the bill is requested, and not at all while the page is hidden. Keep the refresh on becoming visible.
- **Images** (`ItemEditor.tsx`, `LogoField.tsx`): resize in the browser with canvas before upload. Keep transparency for logos and the existing size and type checks.
- **`SetupWizard.tsx`**: guess the currency from the time zone first (`Asia/Karachi` gives PKR), then from the browser language.
- Change the fallback address in `app/layout.tsx`, `app/robots.ts`, `app/sitemap.ts`, `components/landing/demo.ts`, `.env.example` and `README.md` to `https://usetably.vercel.app`. The user has not confirmed this address, so list it in the report.

## Checks
After every phase: `npx tsc --noEmit`, `npx eslint components lib app`, `npm test`, `npm run build`, and the SQL tests for what you changed. Use `npm.cmd` in PowerShell.

At the end, in a browser (`npm run dev`) with temporary accounts:
- A guest joins with `03001234567` and orders; staff move the order on and settle the bill.
- Deleting a used table leaves the profit page unchanged.
- Invite a new email, an existing account, a duplicate and an expired invite.
- Remove a staff member and delete another. Transfer, close and reopen a restaurant.
- Run `scripts/responsive-check.js` on the changed screens.

Use a temporary restaurant, not the existing ones. Supabase really sends invite emails, so never invite invented addresses; ask the user for a test inbox. If `SUPABASE_SECRET_KEY` is missing from `.env.local`, test the `email_not_configured` path and report real email delivery as **not verified**. Only a message arriving in an inbox proves delivery.

## Documents
- Update `docs/implementation-plan.md` after each phase.
- Write `docs/audit-report.md`: each issue with category, severity, evidence, cause and fix. Separate confirmed issues from potential ones.
- Write `docs/final-implementation-report.md`: what changed, database changes, security, tests with results, cost effect, what is untested, known limits, and what the user must do.
- Correct `CLAUDE.md` where it is now wrong (invites are emailed, consent, table deletion, new functions) in a few short lines. Tick finished items in `docs/TASKS.md`.

Known gaps to list in the report, not fix: `ItemEditor` saves a dish in several separate requests; replaced images are never deleted; leaked-password protection is off; anonymous sign-in has no captcha; migration names in the live database differ from the repo.

## Left for the user
- `SUPABASE_SECRET_KEY` in `.env.local`. The Vercel side is postponed.
- Supabase dashboard: SMTP sender and domain, Site URL, redirect URLs (`/join/**`, `/login`, `/reset-password`), and both email templates.

Work through the steps without asking for approval between phases. Stop only for a decision that belongs to the user. Finish with a short summary: done, not verified, and what the user must do.
