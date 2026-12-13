# Handoff: finish simulation run R1213 (stage F + final report)

Paste everything below into a new Claude Code session opened in `C:\Users\anas\Desktop\development\Tably`.

---

Work in the Tably repo. First read `CLAUDE.md` and `docs/WORKING-DIRECTION.md`. Invoke `caveman`, `karpathy-guidelines` and `superpowers:verification-before-completion` first. Use `supabase:supabase` for the DB and log checks.

## Context

Run R1213A (2026-12-13) tested production `https://usetably.vercel.app` with the Elclassico venue (slug `elclassico-33ff88`). Stages A-E passed. Evidence: `sim/out/R1213A/`, `sim/out/evidence-qr.json`, `sim/out/qr-paths.json`. Scripts: `sim/lib.mjs`, `sim/run.mjs`, `sim/qr-check.mjs`, `sim/integrity.sql`. `sim/` is untracked: never commit it or `.env.local`. Test logins are `TEST_OWNER_*` / `TEST_STAFF_*` in `.env.local`; never print them.

Fixes landed after R1213A (check `git log`):
- P0 QR origin: `lib/site.ts` `siteUrl()` strips trailing slashes; all `NEXT_PUBLIC_SITE_URL` users go through it (QR sheet, invites, metadata, robots, sitemap, landing demo QR). The Vercel env value itself must be `https://usetably.vercel.app`: confirm with the user that it was changed and redeployed.
- P3 unknown/closed table slug now returns 404: the check moved to `app/t/[slug]/layout.tsx`, outside `loading.tsx`'s Suspense (inside it, `notFound()` fired after streaming began, so status was 200).
- P3 welcome button below the fold: new `compact:` variant (max-height 760) plus a two-column `short:` layout in `Welcome.tsx`. Button fits at 390x844, 360x640, 844x390, 1440x900. Still 22 px below at 320x568 for a returning guest (not fixed).
- P3 slow table add (1.9-3.5 s): not fixed. Cause: `run()` in `components/admin/AdminApp.tsx` does the insert, then `router.refresh()` reruns the whole `/admin` server page (11 Supabase queries). Fix = local optimistic table state; it is a roadmap item.
- Open decision: Supabase anonymous sign-in limit (default 30/hour per IP; one restaurant Wi-Fi = one IP). Ask the user what they decided.

## Steps

1. Re-check P0 on production: `node sim/qr-check.mjs`. All cards must encode `https://usetably.vercel.app/t/<slug>` (no `//`) and each must open the right table. Also `curl -I` a bogus `/t/` slug and a closed `chestbest` table slug: both must be 404.
2. Ask the user to approve stage F, then run `SIM_RUN=R1213B node sim/run.mjs load 5,10,20 120` (5 > 10 > 20 guests, 2 minutes per step). Stop at the first rate limit or when p95 doubles against the 5-guest step. Note the time window.
3. For that window: Vercel `get_runtime_errors` and `get_runtime_logs`; Supabase `get_advisors` (security + performance) and `query_logs` (api, postgres, auth). Count anonymous sign-in 429s.
4. Re-run `sim/integrity.sql` with the run tag changed to `R1213B` (read-only through `execute_sql`). Expect 0 violations.
5. Write `docs/sim-report-2026-12-13.md`: every bug P0-P3 with repro, expected, actual, evidence path, root cause and fix; readiness split into verified working / verified broken / not tested / inconclusive; a remediation roadmap (include the table-add refresh, the 320x568 fold and the anonymous limit). Publish it as a private artifact page and give the user the link.
6. Remind the user to rotate both test passwords.

Rules: Supabase writes or migrations need the user's approval. Commit only when asked (caveman-commit, no attribution trailer, `git -c safe.directory=*`, commit on dev, merge into main, push both).
