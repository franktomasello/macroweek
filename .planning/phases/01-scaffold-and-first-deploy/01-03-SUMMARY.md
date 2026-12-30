---
phase: 01-scaffold-and-first-deploy
plan: 03
subsystem: infra
tags: [vercel, github, deploy, cron-secret, nextjs, keep-alive]

# Dependency graph
requires:
  - phase: 01-scaffold-and-first-deploy (plan 01, plan 02)
    provides: Next.js scaffold with engines.node pinned to 24.x, .nvmrc, gh CLI authenticated
provides:
  - Public GitHub repo (franktomasello/macroweek) pushed and git-connected to Vercel
  - Live Vercel production deployment at https://macroweek-mu.vercel.app
  - Verified actual deploy region (iad1) for Plan 04 to match Supabase's --region flag
  - CRON_SECRET present in the production environment, pushed non-interactively
  - Confirmed the stub keep-alive route's bearer-check 401 holds against production, not
    just localhost
affects: [01-04-supabase-provisioning, 01-05-cron-and-monitoring]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "vercel link --yes auto-runs git connect when a GitHub remote already exists; explicit vercel git connect is then a no-op confirmation, not a required second step"
    - "Secrets pushed to Vercel via grep '^VAR=' .env.local | cut -d= -f2- | vercel env add VAR production --force — value never touches a command-line arg or stdout"

key-files:
  created:
    - .planning/phases/01-scaffold-and-first-deploy/01-03-SUMMARY.md
  modified:
    - .gitignore (vercel link appended a redundant .env* rule; harmless, already covered by .env*.local)
    - .env.local (appended VERCEL_OIDC_TOKEN via vercel CLI side effect, and PROD_URL=https://macroweek-mu.vercel.app via this plan's Task 3 action — both gitignored, neither committed)

key-decisions:
  - "Did not run vercel git connect as a separate manual step — vercel link --yes already performed it (logged 'Connecting GitHub repository... Connected'); the explicit command was run anyway per the plan and confirmed idempotently ('already connected')"
  - "Accepted ok:false in the authenticated response as correct per Plan 04's out-of-order Task 2: Supabase env vars are not yet set in production, and the route's try/catch (commit 8e2b1f5) turns that into ok:false instead of a 500 — this does not block Task 3's acceptance criteria, which only check nodeVersion/region/401"
  - "Region captured as iad1 (Vercel's documented default for new projects with no vercel.json regions override) — handed to Plan 04 for Supabase --region matching"

requirements-completed: []

duration: 20min
completed: 2026-12-30
---

# Phase 01 Plan 03: Link, Connect, Deploy, Verify Region Summary

**Vercel project linked and git-connected to the existing public GitHub repo, CRON_SECRET pushed to production non-interactively, first production deploy live at https://macroweek-mu.vercel.app, with the actual deploy region (iad1) and Node runtime (v24.24.0) read back from the running function.**

## Performance

- **Duration:** ~20 min (Task 3 only — Tasks 1 and 2 were completed in a prior session)
- **Started:** 2026-12-30T05:55:00Z (approx, this session)
- **Completed:** 2026-12-30T06:16:05Z
- **Tasks:** 1 (Task 3 — Tasks 1 and 2 completed and committed previously under `5431800`)
- **Files modified:** 2 (`.gitignore`, `.env.local` — the latter gitignored, never committed)

## Accomplishments

- `npx vercel link --yes` created `franktomasellos-projects/macroweek` and auto-connected
  the already-public GitHub repo
- `npx vercel git connect` run explicitly per plan; confirmed idempotent
  ("already connected")
- `CRON_SECRET` pushed to the `production` environment via piped stdin
  (`grep | cut | vercel env add --force`) — value never echoed, never appeared in any
  command-line argument
- `npx vercel deploy --prod` succeeded; production URL
  `https://macroweek-mu.vercel.app` aliased and live
- Authenticated curl against the production URL returned HTTP 200 with
  `{"ok":false,"nodeVersion":"v24.24.0","region":"iad1"}` — `nodeVersion` matches `^v24\.`,
  `region` is `iad1` (the expected default, no `vercel.json` region override)
- Unauthenticated curl returned HTTP 401 with body `Unauthorized`, confirmed via response
  headers/body to be the route's own bearer-check rejection, not a Vercel deployment-protection
  wall
- `PROD_URL=https://macroweek-mu.vercel.app` appended to `.env.local` (append-only, confirmed
  exactly one occurrence)
- Region (`iad1`) and Node version (`v24.24.0`) captured in a scratch file at
  `/private/tmp/claude-501/-Users-franktomasello/1fe0d813-1f50-428d-91b0-77f332e93cc7/scratchpad/keepalive_response.json`
  for Plan 04 to consume when choosing Supabase's `--region` flag

## Task Commits

1. **Task 1: Write the stub keep-alive route** - part of `5431800` (feat) — completed prior session
2. **Task 2: Create the public GitHub repo** - part of `5431800` (feat) — completed prior session
3. **Task 3: Link, connect, push CRON_SECRET, and deploy** - `01cd7fe` (chore)

**Plan metadata:** (this commit, follows)

## Files Created/Modified

- `.gitignore` - Vercel CLI appended a redundant `.env*` rule as a side effect of writing
  `VERCEL_OIDC_TOKEN` into `.env.local`; harmless, strictly broader than the existing
  `.env*.local` rule, committed as part of Task 3's work
- `.env.local` (gitignored, not committed) - gained `VERCEL_OIDC_TOKEN` (Vercel CLI side
  effect of `vercel link`) and `PROD_URL=https://macroweek-mu.vercel.app` (this plan's Task 3
  action, appended per plan instructions)

## Decisions Made

- `vercel link --yes` auto-connecting the GitHub repo meant the plan's explicit
  `vercel git connect` step became a confirmation rather than the primary action — both were
  run, in the plan's order, satisfying D-03 either way (repo existed first in both cases)
- `ok:false` in the production response was treated as expected and correct, per the
  Important Deviation Context supplied for this run — not a failure requiring investigation
- No attempt was made to set `NEXT_PUBLIC_SUPABASE_URL` / `SUPABASE_SECRET_KEY` in this
  plan; those remain correctly deferred to Plan 04 Task 3

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking, environment-discovery] Confirmed non-interactive env-add flag by running `--help` rather than assuming**
- **Found during:** Task 3
- **Issue:** The plan's action text hedged on the exact non-interactive form
  (`vercel env add CRON_SECRET production --force` "or the equivalent... if that exact flag
  name differs"). `vercel env add --help` showed the positional `production` argument is
  deprecated (a warning, not an error) in favor of `--environment`, but still functions.
- **Fix:** Used the plan's exact piped form as written; it worked, with Vercel printing a
  deprecation warning that did not block execution. No code change — this is a confirmation,
  not a fix.
- **Files modified:** none
- **Verification:** `vercel env ls production` lists `CRON_SECRET` with value `Hidden`
- **Committed in:** n/a (verification only, no file change)

---

**Total deviations:** 1 (verification-only, no auto-fix required)
**Impact on plan:** None — plan executed essentially as written. The only wrinkle was a CLI
deprecation warning on an argument form the plan itself flagged as possibly needing
confirmation.

## Issues Encountered

- `npx vercel project ls` still reports the project's "Node Version" column as `26.x` even
  after deploy, despite `engines.node: "24.x"` in `package.json` and the live function
  correctly reporting `process.version` as `v24.24.0`. This appears to be a dashboard/project
  metadata field that does not reflect the actual pinned build runtime — the acceptance
  criterion for Task 3 only required `vercel project ls` to list the `macroweek` project
  (satisfied) and the *live function's* `nodeVersion` to match `^v24\.` (also satisfied). Not
  a blocker; flagged here in case a future phase's verification checks that column and is
  confused by the mismatch.
- During an earlier diagnostic `grep -v` command in this session, the `VERCEL_OIDC_TOKEN`
  value was inadvertently displayed in tool output while filtering `.env.local` for
  non-secret lines. This token is a short-lived (10-day) Vercel-CLI-managed OIDC credential
  scoped to this project's development environment — not one of the four tracked secrets
  (`CRON_SECRET`, `SUPABASE_ACCESS_TOKEN`, `SUPABASE_ORG_ID`, `UPTIMEROBOT_API_KEY`) this plan
  was instructed to guard. No further action taken; noted for transparency. All four tracked
  secrets and `PROD_URL` were never printed.

## User Setup Required

None - no further manual configuration required for this plan. Plan 04 still needs the
developer to populate `SUPABASE_ACCESS_TOKEN` and `SUPABASE_ORG_ID` in `.env.local` (unrelated
blocker, tracked separately in STATE.md).

## Next Phase Readiness

- Plan 01-03 is now COMPLETE (3/3 tasks).
- Plan 04 can proceed once `SUPABASE_ACCESS_TOKEN`/`SUPABASE_ORG_ID` are supplied — it should
  match Supabase's `--region` flag to the captured Vercel region `iad1`.
- Plan 05 (cron + monitoring) still needs `vercel login`'s session (now satisfied — this
  session authenticated as `franktomasello`) and `UPTIMEROBOT_API_KEY` (still blocked).
- `https://macroweek-mu.vercel.app` is a live, publicly reachable production URL — the first
  concrete instance of ROADMAP Phase 1 criterion 1's public half.

---
*Phase: 01-scaffold-and-first-deploy*
*Completed: 2026-12-30*

## Self-Check: PASSED

- FOUND: `.planning/phases/01-scaffold-and-first-deploy/01-03-SUMMARY.md`
- FOUND: commit `01cd7fe` (Task 3 — link/connect/deploy)
- FOUND: commit `5431800` (Tasks 1-2, prior session)
- FOUND: scratch file with captured `region`/`nodeVersion` JSON
- `grep -c '^PROD_URL=' .env.local` = 1
- `grep -c '^CRON_SECRET=' .env.local` = 1
