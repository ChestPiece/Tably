# Audit implementation: progress

Approved plan, status as of 2026-12-12. Findings are in `docs/audit-report.md`, results in `docs/final-implementation-report.md`.

| Phase | Status |
|---|---|
| A. Data safety | Done. `20261212000001_data_safety.sql` applied, `data_safety.sql` passes |
| B. Invitations | Code done. `20261212000002_invite_email.sql` applied, `invites.sql` and `invites_expiry.sql` pass. **Real email delivery not verified**: no secret key and no SMTP yet |
| C. Accounts | Done. `20261212000003_accounts.sql` applied, `account_deletion.sql` passes, browser-checked |
| D. Phone, consent, privacy, language | Done. `20261212000004_phone_notice.sql` applied, `guests.sql` passes, browser-checked |
| E. Cost and cleanup | Done. Unit tests and browser checks pass |

Nothing is committed or deployed.

## Changes from the approved plan
- Table deletion is guarded by a trigger (`TABLE_IN_USE`), not a `delete_table` function, so every delete path meets the same rule.
- Staff removal, the last-owner rule and closing a restaurant are also triggers, for the same reason. "Remove from team" keeps its current call.
- Staff names are stored on the shift at clock-in, not at removal.
- Invite sending is capped at 30 a day per restaurant, because sign-up is open and the email quota is shared.

## Needed from the owner of the project
See "What you must do" in `docs/final-implementation-report.md`.
