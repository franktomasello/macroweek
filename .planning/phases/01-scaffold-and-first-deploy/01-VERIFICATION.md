---
phase: 01-scaffold-and-first-deploy
verified: 2027-01-01T16:50:00Z
status: human_needed
score: 5/5 must-haves verified
overrides_applied: 0
human_verification:
  - test: "Replace the legacy service_role key with the sb_secret_ key in the Vercel Production variable SUPABASE_SECRET_KEY (and .env.local), then redeploy"
    expected: "After the next 07:00-07:59 UTC cron window, keep_alive.pinged_at carries that day's date (read it before calling the route)"
    why_human: "The secret key is revealed only in the Supabase dashboard. Supabase says it will remove service_role keys in early 2027 (no exact date found), which can fall inside the goal's one-month window. If it does, the keep-alive write fails while the uptime check stays green."
---

# Phase 1: Scaffold and First Deploy Verification Report

**Phase Goal:** A live, correctly-pinned URL exists in the first sitting, and it will still be live a month from now
**Verified:** 2027-01-01
**Status:** human_needed
**Re-verification:** No, initial verification

The five success criteria hold. One human action remains for the "still live a month from now" half of the goal.

Note on mode: ROADMAP marks this phase `mode: mvp`, but its goal is not a user story (`user-story.validate` returns false). The verifier rules would refuse MVP-mode verification, so this report checks the goal and success criteria directly, as requested. There is no User Flow Coverage table.

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Public HTTPS URL serves the app; route reports `process.version` `v24.`, agreeing with `engines.node` and `.nvmrc` | VERIFIED | Re-run: `https://macroweek-mu.vercel.app/` returned 200, title MacroWeek; HTTP redirects 308 to HTTPS. Build log of the current production deployment (commit 63fb9d4) says `engines.node` 24.x overrides the project setting 26.x; deployment metadata `nodeVersion: 24.x`. `.nvmrc` is 24. Not re-run: the runtime string needs `CRON_SECRET`; recorded value `v24.24.0` (01-03 and 01-04 SUMMARY), from an earlier deployment. |
| 2 | `npm ci` on a fresh clone has no peer failures; TypeScript 6.0.3, `@types/node` 24.x | VERIFIED | Re-run: fresh GitHub clone, empty cache, `npm ci` exit 0 (462 packages); `npm ci --strict-peer-deps --dry-run` exit 0; `npm ls` exit 0; installed `typescript@6.0.3`, `@types/node@24.19.5`, one copy of each. All 568 lockfile `resolved` URLs are on registry.npmjs.org. Caveat: this machine reaches packages through the gitignored `.npmrc`, so a clone using the public registry directly was not re-run. |
| 3 | Cron succeeded at least twice in production, each with a real write; independent monitor reports up | VERIFIED | Recorded, not re-run. Run 1 2026-12-31 07:41:05 (STATE.md run log). Run 2: orchestrator's read-only `service_role` query returned `pinged_at 2027-01-01T07:41:05.831+00:00`, before any call to the route. `vercel crons ls` and deployment metadata show `/api/keep-alive` at `0 7 * * *`. `gh run list`: scheduled uptime runs 2026-12-31 22:50, 2027-01-01 03:46 and 12:43 UTC, all success. Strength: run 2 is a direct database read; run 1 survives only as the written log, since the single row is overwritten. The matching time on both days fits the schedule. |
| 4 | Wrong or missing `CRON_SECRET` rejected; secret prefix absent from client bundle | VERIFIED | Re-run live: no header and `Bearer undefined` both returned 401. Local build of the clone: wrong, undefined and lowercase-scheme headers returned 401 with zero database writes; unset secret returned 500. Build with sentinel secrets: no match for `sb_secret_`, sentinels, variable names or `service_role` in `.next/static` or prerendered output. The 10 assets the live page references contain no `sb_secret_`, `service_role` or JWT prefix. Importing `admin.ts` from a client component fails the build (`server-only`) and lint. |
| 5 | Migration 001 applied; RLS on with no policies; publishable key reads zero rows | VERIFIED | Live half is recorded, not re-run: 01-04 SUMMARY records RLS enabled, 0 policies, no anon/authenticated grants; 01-05 records `401 / 42501` with the publishable key (stricter than `200 []`, still zero rows). Row existence is confirmed by criterion 3's query. Corroboration re-run: the migration replayed on in-memory Postgres (PGlite, Supabase-like roles) gave RLS true, 0 policies, `service_role` upsert and select succeed, delete 42501, anon and authenticated 42501; with SELECT deliberately granted to anon, RLS alone still returned 0 rows. This checks the SQL, not the live project's current state. |

**Score:** 5/5 truths verified

Plan-level must-haves (pins, region read-back `iad1`, `.env.local` never in git history, dated criterion-3 entry) are consistent with the above. The Supabase region `us-east-1` is recorded evidence only.

One deviation, accepted within CONTEXT's discretion: the monitor is a GitHub Actions workflow rather than UptimeRobot.

### Required Artifacts and Wiring

| Artifact | Status | Details |
|----------|--------|---------|
| `package.json`, `.nvmrc`, `package-lock.json` | VERIFIED | Pins as above |
| `src/app/page.tsx`, `layout.tsx` | VERIFIED | Serves. Still the create-next-app template body, expected before Phase 2 |
| `src/app/api/keep-alive/route.ts` | VERIFIED | Imports `createAdminClient`, upserts, returns version and region |
| `src/lib/supabase/admin.ts` | VERIFIED | `server-only` first line, one importer |
| `supabase/migrations/0001_keep_alive.sql` | VERIFIED | RLS, revoke, narrow grant |
| `vercel.json` | VERIFIED | Cron path matches the route |
| `.github/workflows/uptime.yml` | VERIFIED | Active, scheduled, expects 200 and 401 |

The `verify.artifacts` tool passed all artifacts. `verify.key-links` reported several "Source file not found" results because those links are described in prose rather than as file paths; the code-relevant ones were checked by hand.

### Data-Flow Trace

The only dynamic flow is route to database. Against a local mock of PostgREST, an authorized request sent `POST /rest/v1/keep_alive` with `resolution=merge-duplicates`, the secret as `apikey`, and a fresh `pinged_at`. A mocked 403 produced `ok:false` and a logged `42501`. In production the flow is shown by the cron-written row.

### Behavioral Spot-Checks

In the fresh clone, `build`, `lint`, `typecheck`, `test` and `test:e2e` all exit 0. There are no test files yet, so the last two prove nothing about behavior.

### Probe Execution

No probes declared for this phase.

### Requirements Coverage

No requirement IDs are mapped to Phase 1.

### Anti-Patterns Found

No TBD, FIXME, XXX, TODO or placeholder markers in source or config. No secret-shaped strings in git history.

| Item | Severity | Impact |
|------|----------|--------|
| Production uses the legacy `service_role` key | Warning | See Human Verification |
| Uptime check treats 200 and 401 as healthy and never sees a failed write (the route returns `ok:false` with HTTP 200) | Warning | A dead keep-alive is invisible to the monitor |
| GitHub runs the half-hourly schedule only every few hours | Info | An outage can go unreported for hours |
| GitHub disables schedules after 60 days without repository activity | Info | Outside the one-month window if the last push was 2027-01-01 |
| Template page links ("Deploy Now") on the public URL | Info | Replaced by later UI work |

Already tracked and not Phase 1 gaps: WR-03, WR-09 (Phase 2), WR-06 (before the first Phase 4 migration).

### Human Verification Required

#### 1. Move production off the legacy service_role key

**Test:** In the Supabase dashboard (Settings, API Keys), reveal the `sb_secret_` key. Put it in `.env.local` and in the Vercel Production variable `SUPABASE_SECRET_KEY`, then redeploy.
**Expected:** After the next 07:00-07:59 UTC window, `pinged_at` shows that day. Read it before calling the route.
**Why human:** The key cannot be retrieved with the available token.

**Judgement on the goal.** The URL itself would stay up: `/` is prerendered and does not touch Supabase. The keep-alive would not. Once the legacy key is removed the daily upsert fails, and the free project can then be paused after about a week of inactivity. Supabase's API-keys docs page, read today, says "early 2027"; the original announcement (GitHub discussion 29260) says "Late 2026, TBC". No exact date was found, so removal inside the next month cannot be ruled out. Do this now.

### Gaps Summary

No gaps in the five success criteria.

---

_Verified: 2027-01-01_
_Verifier: Claude (gsd-verifier)_
