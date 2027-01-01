---
gsd_state_version: 1.0
milestone: v1.0
milestone_name: milestone
status: executing
stopped_at: Completed 02-06-PLAN.md
last_updated: "2027-01-01T18:09:27.529Z"
last_activity: 2027-01-01 -- Completed 02-06 (overlays, calendar, messages)
progress:
  total_phases: 10
  completed_phases: 0
  total_plans: 13
  completed_plans: 11
  percent: 0
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-12-29)

**Core value:** At a glance, know how this week is going against the targets you set for it.
**Current focus:** Phase 02 — foundations-and-gates

## Current Position

Phase: 02 (foundations-and-gates) — EXECUTING
Plan: 7 of 8
Plans complete: 6 of 8
Phase 01: 5 of 5 plans, verified 5/5, open for one user action (01-HUMAN-UAT.md)
Last activity: 2027-01-01 -- Completed 02-06 (overlays, calendar, messages)

Progress: [████████░░] 75% of Phase 2 plans

Live at https://macroweek-mu.vercel.app, region `iad1`. Each plan has a SUMMARY with its deviations.

## Blockers

- **Production uses the legacy `service_role` key, and Supabase plans to remove those in early 2027.**
  When that happens the keep-alive cron fails and the database can be paused. Only the user can fix it:
  copy the `sb_secret_…` key from the Supabase dashboard into `.env.local` and the Vercel project, then
  redeploy. The API returns that key masked, so it cannot be fetched from here (01-04-SUMMARY, item 3).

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
- The Supabase project is not CLI-linked. `supabase/config.jsonc` is for the local and CI database only. `SUPABASE_DB_PASSWORD`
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
| Phase 02 P01 | 8min | 2 tasks | 8 files |
| Phase 02 P02 | 5min | 2 tasks | 5 files |
| Phase 02 P03 | 8min | 2 tasks | 6 files |
| Phase 02 P04 | 22min | 4 tasks | 46 files |
| Phase 02 P05 | 17min | 3 tasks | 20 files |
| Phase 02 P06 | 18min | 3 tasks | 12 files |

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
- [Phase 02-01]: The dynamic-import gate forbids admin.ts in the data layer too, matching ESLint and CLAUDE.md over the plan wording.
- [Phase 02-02]: Week math throws a RangeError instead of returning a malformed date
- [Phase 02-03]: The RLS harness's other-user update takes the row for itself, so a too-wide using clause fails by name instead of aborting the file
- [Phase 02-04]: The font-heading token maps to Geist like font-sans, so library titles stay Geist
- [Phase 02-05]: The tabs line variant is removed, because its selected state cannot be inverted
- [Phase 02-06]: The drawer swipe handle is on by default, and the outline button sets its own text colour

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
| Verification | Criterion 3: keep-alive cron executed >=2x in production (ROADMAP Phase 1) | **Met 2027-01-01** — 2 of 2 runs confirmed, uptime monitor green | 2026-12-30 |

```
MET 2027-01-01: Criterion 3 (keep-alive cron executed >=2x in production)
Deployed:     2026-12-30
Check back:   2027-01-01
Must be satisfied before: Phase 2's verification gate (/gsd:verify-work for Phase 2)
```

**Run log — append one line per confirmed autonomous execution.**

| # | pinged_at (UTC) | Autonomous? | Evidence |
|---|-----------------|-------------|----------|
| — | 2026-12-30 17:42:10 | no | manual `curl` during 01-04 wiring — does NOT count toward criterion 3 |
| 1 | **2026-12-31 07:41:05** | **yes** | Vercel Cron `0 7 * * *`; no human or agent action at that time; row written by the deployed function |
| 2 | **2027-01-01 07:41:05** | **yes** | Vercel Cron `0 7 * * *`; read at 16:45 UTC with a read-only query as `service_role`, before anything called the route |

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
is run 2.
A later day works too: any timestamp between 07:00 and 07:59 UTC on a new date is an unattended run.
The monitor half of criterion 3 is met by `.github/workflows/uptime.yml`: `gh run list --workflow uptime.yml`.

## Session Continuity

Last session: 2027-01-01T18:09:27.521Z
Stopped at: Completed 02-06-PLAN.md
Resume file: None
