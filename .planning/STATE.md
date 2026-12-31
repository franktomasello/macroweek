---
gsd_state_version: 1.0
milestone: v1.0
milestone_name: milestone
status: executing
stopped_at: "Phase 01: plans 01-02, 01-03, 01-04 COMPLETE. 01-01 and 01-05 are open on one item only, the uptime monitor (UPTIMEROBOT_API_KEY, or a monitor created in the UptimeRobot dashboard). Criterion 3 also needs cron run 2, due 2027-01-01 07:00-07:59 UTC."
last_updated: "2026-12-30T16:12:09.601Z"
last_activity: 2026-12-31
progress:
  total_phases: 10
  completed_phases: 0
  total_plans: 5
  completed_plans: 3
  percent: 0
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-12-29)

**Core value:** At a glance, know how this week is going against the targets you set for it.
**Current focus:** Phase 01 — scaffold-and-first-deploy

## Current Position

Phase: 01 (scaffold-and-first-deploy) — EXECUTING
Plans complete: 3 of 5 (01-02, 01-03, 01-04)
Last activity: 2026-12-31

Progress: [██████░░░░] 60%

| Plan | Status | Remaining |
|------|--------|-----------|
| 01-01 | Task 1 done. Task 2: `gh`, Vercel and Supabase credentials in place | `UPTIMEROBOT_API_KEY` |
| 01-02 | COMPLETE | — |
| 01-03 | COMPLETE. Live at https://macroweek-mu.vercel.app, region `iad1` | — |
| 01-04 | COMPLETE with deviations, see `01-04-SUMMARY.md` | — |
| 01-05 | Task 1 (cron registered) and Task 3 (verification sweep) done | Task 2: uptime monitor |

## Blockers

- **Uptime monitor (01-05 Task 2).** Needs an UptimeRobot account. Either put its Main API Key
  in `.env.local` as `UPTIMEROBOT_API_KEY`, or create an HTTP monitor for the public root in the
  UptimeRobot dashboard, in which case no key is needed.
- **Cron run 2 (criterion 3).** Due 2027-01-01, see Deferred Items.

Phase verification has not been run and the phase is not marked complete: criterion 3 is open.

**Environment constraints for any future executor (not in any plan):**

- Node is shell-scoped. Prefix every Bash call running node/npm/npx with
  `export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 24` — a fresh shell
  defaults to v25.8.2 and fails the 24.15 floor.
- A gitignored project `.npmrc` redirects npm to a reachable feed, because
  registry.npmjs.org is unreachable from this machine. `npm install -g` ignores it and fails.
  **After any install that changes `package-lock.json`, check that every `resolved` URL still says
  `registry.npmjs.org`** — the redirect can write its own host into the lockfile (review CR-01).
- Use `npx vercel` and `npx supabase`; neither is installed globally.
- `vercel login` works headlessly through a device link. `supabase login` does not (needs a TTY).
- The Supabase project is not CLI-linked and has no `supabase/config.toml`. `SUPABASE_DB_PASSWORD`
  in `.env.local` belongs to a project that was never created. Ignore it.

## Performance Metrics

**Velocity:**

- Total plans completed: 0
- Average duration: —
- Total execution time: 0.0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| - | - | - | - |

**Recent Trend:**

- Last 5 plans: —
- Trend: —

*Updated after each plan completion*
| Phase 01 P02 | 35min | 3 tasks | 16 files |
| Phase 01 P03 | 20min | 1 tasks | 2 files |

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- [Roadmap]: Adopted `.planning/research/SUMMARY.md` § Build Order near-verbatim; P0 split into Phase 1 (scaffold + deploy) and Phase 2 (foundations + gates) to respect the one-sitting constraint.
- [Roadmap]: Base UI confirmed over Radix (`shadcn init --base base`). The 390px hands-on check of `calendar`/`select`/`drawer` is a Phase 2 task, not an open question (D-F closed).
- [Roadmap]: Bodyweight is in v1 as the **smoothing layer only** — baseline, weekly rate, 30-day change. Goals, milestones, projections are v2. Logging + the pure smoothing module land in Phase 5; every read-out of the smoothed figure lands in Phase 8.
- [Roadmap]: All three extra schema fields accepted — cardio `duration_minutes` (D-A), `sleep_quality` 1–5 (D-B), `planned_training_days` (D-D).
- [Roadmap]: Milestone boundary sits after Phase 5. The Core Value sentence becomes true there.
- [Phase 01]: 01-02: Scaffolded into a sibling temp dir then merged, passing --no-react-compiler --no-cache-components explicitly (create-next-app's unflagged default silently enables Cache Components) and --no-agents-md (CLAUDE.md already serves that role).
- [Phase 01]: 01-02: At Task 3's human-verify gate, typescript pinned exactly to 6.0.3 (no caret), eslint downgraded from ^10 to ^9, and tailwindcss bumped 4.3.3 -> 4.3.5 to match CLAUDE.md's stated pin and the real on-disk peerDependency ceilings.
- [Phase 01-03]: vercel link --yes auto-connects an already-public GitHub repo; explicit vercel git connect is then an idempotent confirmation, not a required second step

### Pending Todos

[From .planning/todos/pending/ — ideas captured during sessions]

None yet.

### Blockers/Concerns

[Issues that affect future work]

- **Date correctness is risk #1.** Phone + gym + evening sits inside the broken 19:00–midnight window every day, and the bug produces plausible-but-wrong numbers rather than a crash. Structural defence lands in Phase 2 (branded `IsoDate`, TZ test matrix, CI greps); the SQL-side CHECK lands in Phase 4.
- **Later DDL has never been executed.** Migration 0001 is live and was re-tested 2026-12-31 on Postgres 17 as the runtime roles: `service_role` can upsert but not delete, `anon` and `authenticated` can neither read nor write. (The first local test ran as the table owner and missed a missing `service_role` grant. Always `set role` to the runtime role.) Still unverified: the `week_start` CHECK and the composite-PK `onConflict` column lists, which arrive in Phase 4+.
- **The remote migration ledger is EMPTY — first `supabase db push` will abort (WR-06).** `supabase_migrations.schema_migrations` does not exist on project `wejtecngymkmmiqdaeja`: migration 0001 was applied through the Management API query endpoint, not `db push`, so nothing recorded it. The next real `db push` after linking will replay `0001_keep_alive.sql`, hit `42P07 relation "keep_alive" already exists`, and abort — taking any queued `0002_*` with it. A ledger row was deliberately NOT fabricated: a wrong entry is worse than none, because it would make `db push` silently skip a migration that never ran. **Resolve before the first Phase 4 migration**, by either (a) linking and reconciling with `supabase migration repair --status applied 0001`, or (b) dropping `public.keep_alive` on the remote and letting a clean `db push` recreate it (safe — the table holds one disposable heartbeat row). Note also that `0001_` is not the CLI's conventional 14-digit timestamp version format; confirm `supabase migration list` recognises it while reconciling.
- **`globals.css` does not implement the documented dark-mode contract (WR-03).** Uses `prefers-color-scheme` rather than `@custom-variant dark (&:is(.dark *))`, hex rather than oklch, and defines no `--chart-1..5`. Phase 2: replace the media block, do not add alongside it, or OS dark mode will override an explicit light theme.
- **The 24.15 Node floor exists only in prose (WR-09).** `engines.node` is `24.x` and `.nvmrc` is `24`, so both allow 24.0. Tighten both when Phase 2 adds the CI check that compares them.
- **No Content-Security-Policy yet.** `nosniff`, frame denial and a referrer policy are set in `next.config.ts` (2026-12-31). A CSP is not in any phase's criteria. Add it to Phase 10, once the theme script and OAuth redirect exist to write it against.
- **Signup-disable ordering trap (Phase 3).** Sign in once with your own Google account *before* disabling "Allow new users to sign up", or you lock yourself out of your own app.
- **No automated gate verifies that the numbers are right.** Nothing checks that Tuesday's cardio shows up under Tuesday. Once a week, compare what the app says against what you remember doing — this is part of the phase-verification ritual for Phases 5 and 6, not a backlog item.
- **Unresolved: Next 16 read-your-writes API** (`updateTag` vs `refresh` vs `revalidatePath`). 30 focused minutes in Phase 5, answered inside the `mutation()` wrapper.
- **Unresolved: Recharts 3 ↔ shadcn chart selector drift.** Expected 30-minute verification pass in Phase 8 with a phone in hand, in both themes.

## Deferred Items

Items acknowledged and carried forward from previous milestone close:

| Category | Item | Status | Deferred At |
|----------|------|--------|-------------|
| Verification | Criterion 3: keep-alive cron executed >=2x in production (ROADMAP Phase 1) | **1 of 2 runs confirmed** — check back 2027-01-01 | 2026-12-30 |

```
DEFERRED: Criterion 3 (keep-alive cron executed >=2x in production)
Deployed:     2026-12-30
Check back:   2027-01-01
Must be satisfied before: Phase 2's verification gate (/gsd:verify-work for Phase 2)
```

**Run log — append one line per confirmed autonomous execution.**

| # | pinged_at (UTC) | Autonomous? | Evidence |
|---|-----------------|-------------|----------|
| — | 2026-12-30 17:42:10 | no | manual `curl` during 01-04 wiring — does NOT count toward criterion 3 |
| 1 | **2026-12-31 07:41:05** | **yes** | Vercel Cron `0 7 * * *`; no human or agent action at that time; row written by the deployed function |
| 2 | *(expected ~2027-01-01 07:0x)* | — | — |

**Why a run log is necessary — criterion 3 is not retrospectively verifiable
without it.** Two independent constraints, both confirmed 2026-12-31:
1. `public.keep_alive` holds a **single row** (`id smallint primary key default 1`
   + `keep_alive_single_row` CHECK) and the route *upserts* it, so only the
   **latest** ping is ever visible. `select count(*)` returns 1 forever; the
   number of executions is not stored anywhere in the database.
2. Vercel Hobby does not keep runtime logs that long. `vercel logs --since` for the 07:41
   window, queried ~9h later, returned "The hobby plan does not retain runtime logs for the
   requested time range." The dashboard's Cron Jobs page has not been checked.

A `ping_count` column would make this self-verifying, but needs migration `0002`, and the
remote migration ledger has to be repaired first (WR-06).

**Check-back procedure (2027-01-01, after 08:00 UTC).** Read the row BEFORE calling the route:
any authorized request to `/api/keep-alive` overwrites `pinged_at` and destroys the evidence.
Query `select pinged_at from public.keep_alive;`. A 2027-01-01 timestamp between 07:00 and 07:59
is run 2. The monitor half of criterion 3 still needs 01-05 Task 2.

## Session Continuity

Last session: 2026-12-31
Stopped at: Phase 01: plans 01-02, 01-03, 01-04 COMPLETE. 01-01 and 01-05 are open on one item only, the uptime monitor (UPTIMEROBOT_API_KEY, or a monitor created in the UptimeRobot dashboard). Criterion 3 also needs cron run 2, due 2027-01-01 07:00-07:59 UTC.
Resume file: .planning/phases/01-scaffold-and-first-deploy/01-05-PLAN.md
