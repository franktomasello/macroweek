---
gsd_state_version: 1.0
milestone: v1.0
milestone_name: milestone
status: executing
stopped_at: "Phase 01-03: Task 3 complete (link, connect, push CRON_SECRET, deploy). Plan 01-03 is now COMPLETE (3/3). Region captured as iad1, nodeVersion v24.24.0. Still blocked: 01-01 Task 2 needs vercel login (now resolved this session) + Supabase/UptimeRobot creds; 01-04 Tasks 1/3 need SUPABASE_ACCESS_TOKEN/SUPABASE_ORG_ID; 01-05 Tasks 2/3 need UPTIMEROBOT_API_KEY."
last_updated: "2026-12-30T16:12:09.601Z"
last_activity: 2026-12-30
progress:
  total_phases: 10
  completed_phases: 0
  total_plans: 5
  completed_plans: 2
  percent: 0
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-12-29)

**Core value:** At a glance, know how this week is going against the targets you set for it.
**Current focus:** Phase 01 — scaffold-and-first-deploy

## Current Position

Phase: 01 (scaffold-and-first-deploy) — EXECUTING, blocked on credentials
Plans complete: 2 of 5 (01-02, 01-03). Tasks complete: ~10.5 of 14.
Last activity: 2026-12-30

Progress: [████░░░░░░] 40%

**Do not resume from a single plan.** Three plans are each partially (or not at
all) done and blocked at different tasks. Earlier executors wrote `stopped_at`
last-writer-wins, so that field names only the most recent plan and
under-reports the rest. This table is the authoritative resume point:

| Plan | Done | Blocked at | Needs |
|------|------|-----------|-------|
| 01-01 | Task 1 (Node v24.24.0, floor verified) | Task 2 | Supabase + UptimeRobot credentials below (`vercel login` resolved 2026-12-30) |
| 01-02 | **COMPLETE** (3/3, SUMMARY written) | — | — |
| 01-03 | **COMPLETE** (3/3, SUMMARY written). `vercel link --yes` + `git connect`, `CRON_SECRET` pushed to production, `vercel deploy --prod` live at https://macroweek-mu.vercel.app, region `iad1`/nodeVersion `v24.24.0` captured for 01-04 | — | — |
| 01-04 | Task 2 (migration 001, admin.ts, route ext) — ran OUT OF ORDER, ahead of Task 1 | Tasks 1, 3 | `SUPABASE_ACCESS_TOKEN`, `SUPABASE_ORG_ID` (match Supabase `--region` to Vercel's `iad1`, confirmed by 01-03) |
| 01-05 | **Task 1 DONE** — `vercel.json` committed (adf4c86) *before* 01-03 Task 3's `vercel deploy --prod`, so that deploy registered the cron. Verified live: `npx vercel crons ls` → `/api/keep-alive  0 7 * * *`. Do NOT redeploy to "register" it. | Tasks 2, 3 | `UPTIMEROBOT_API_KEY` (Task 2); Task 3's sweep also needs 01-04 complete |

## Blockers

Remaining Phase 01 work is gated on two human-only auth flows (the third, Vercel
CLI login, was resolved this session — authenticated as `franktomasello`). Each
mints a credential that proves the developer's identity, so neither can be
automated. `gh` is already authenticated (`franktomasello`) and needs no action.

| Credential | Where | Gates |
|------------|-------|-------|
| `SUPABASE_ACCESS_TOKEN` + `SUPABASE_ORG_ID` | supabase.com/dashboard/account/tokens + org settings — **or** run `supabase login` in a real terminal, after which `supabase orgs list` yields the org id and the env var is unnecessary | 01-04 Tasks 1, 3 |
| `UPTIMEROBOT_API_KEY` | uptimerobot.com → My Settings → API Settings | 01-05 Task 2 |

**Tested, do not retry:** `vercel login` CAN be driven headlessly — it emits an
OAuth device URL + code and polls, so an agent can start it and hand the developer
a one-click link (done successfully 2026-12-30). `supabase login` CANNOT: it exits
with `LoginMissingTokenError: Cannot use automatic login flow inside non-TTY
environments`. Its `--session`/`--code` flags only resume a flow a TTY started.
So Supabase needs either a dashboard-minted PAT or `supabase login` run in the
developer's own terminal.

`.env.local` already exists (gitignored) with all three keys present as empty
placeholders plus a populated `CRON_SECRET`. Append values only — never overwrite.

Phase verification and completion were intentionally NOT run: 4 of 5 plans are
incomplete, so marking the phase done would be false.

**Environment constraints for any future executor (not in any plan):**

- Node is shell-scoped. Prefix every Bash call running node/npm/npx with
  `export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 24` — a fresh shell
  defaults to v25.8.2 and fails the 24.15 floor.

- A gitignored project `.npmrc` redirects npm to a reachable feed. Without it npm
  resolves registry.npmjs.org, which is unreachable here (ENOTCONN). Never commit
  it; never `npm install -g` (global installs ignore it and always fail).

- Vercel CLI is `npx vercel` only — the global install path is blocked.
- 01-04 Task 1 BLOCKED: SUPABASE_ACCESS_TOKEN returns 403 Forbidden on POST /v1/projects. supabase projects create macroweek --org-id kstpgdjrpohcebvtjcpn --db-password *** --region us-east-1 --yes fails with {message:Forbidden}, no scope name given (unlike the earlier GET /v1/organizations 403 which did name organizations_read). Confirmed identically via npx supabase CLI (--debug) and a direct curl POST to https://api.supabase.com/v1/projects -- same bare 403 both ways, not a CLI bug. GET /v1/projects still works (200). Token appears to lack a project-creation write scope. A SUPABASE_DB_PASSWORD was generated via openssl rand -base64 24 and appended to .env.local (gitignored, never printed) for reuse once a capable token is supplied -- do not regenerate it. Needs a new/escalated SUPABASE_ACCESS_TOKEN with project-creation permission, minted at supabase.com/dashboard/account/tokens. Do not retry against alternate endpoints or attempt to widen the token's scope programmatically -- only the developer can mint a new token.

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
- [Phase 01-03]: ok:false in the keep-alive route's authenticated production response is correct and expected until Plan 04 Task 3 sets Supabase env vars; Task 3's acceptance criteria only check nodeVersion/region/401, not ok

### Pending Todos

[From .planning/todos/pending/ — ideas captured during sessions]

None yet.

### Blockers/Concerns

[Issues that affect future work]

- **Date correctness is risk #1.** Phone + gym + evening sits inside the broken 19:00–midnight window every day, and the bug produces plausible-but-wrong numbers rather than a crash. Structural defence lands in Phase 2 (branded `IsoDate`, TZ test matrix, CI greps); the SQL-side CHECK lands in Phase 4.
- **The DDL has never been executed** — ~~fully~~ **partially resolved 2026-12-30 for migration 0001 only.** Executed against real Postgres 17.12 in a throwaway Docker container (plain `postgres:17-alpine`, with `anon`/`authenticated` roles created by hand; deliberately NOT `supabase start`, to avoid creating `supabase/config.toml` while 01-04 Task 1 is blocked). Migration applied cleanly, and 8/8 security probes passed: RLS enabled with 0 policies, all `anon`/`authenticated` grants revoked, owner upsert allowed (the secret-key client path), single-row CHECK rejects `id=2`, and anon SELECT/INSERT/UPDATE/DELETE plus authenticated SELECT/INSERT all denied. Still unverified: the `week_start` CHECK and composite-PK `onConflict` column lists (Phase 4+ tables, not written yet) — keep watching those on their first `supabase db push`.
- **The remote migration ledger is EMPTY — first `supabase db push` will abort (WR-06).** `supabase_migrations.schema_migrations` does not exist on project `wejtecngymkmmiqdaeja`: migration 0001 was applied through the Management API query endpoint, not `db push`, so nothing recorded it. The next real `db push` after linking will replay `0001_keep_alive.sql`, hit `42P07 relation "keep_alive" already exists`, and abort — taking any queued `0002_*` with it. A ledger row was deliberately NOT fabricated: a wrong entry is worse than none, because it would make `db push` silently skip a migration that never ran. **Resolve before the first Phase 4 migration**, by either (a) linking and reconciling with `supabase migration repair --status applied 0001`, or (b) dropping `public.keep_alive` on the remote and letting a clean `db push` recreate it (safe — the table holds one disposable heartbeat row). Note also that `0001_` is not the CLI's conventional 14-digit timestamp version format; confirm `supabase migration list` recognises it while reconciling.
- **CLAUDE.md claims an ESLint import-chain guard that does not exist (WR-02).** The `no-restricted-imports` rule said to enforce `components -> src/lib/db/* -> src/lib/supabase/*` is absent from `eslint.config.mjs`. `admin.ts`'s whole safety argument is "imported by exactly one route" — true today, verified — but nothing fails the build if a second importer lands. Add the rule before Phase 2 widens the import graph.
- **`noUncheckedIndexedAccess` is off (WR-05).** `strict: true` does not include it. Turn it on in `tsconfig.json` BEFORE `src/lib/domain/week.ts` is written — otherwise `days[i]` on 7-element week arrays types as non-optional and the date work loses a real guard.
- **`globals.css` does not implement the documented dark-mode contract (WR-03/WR-04).** Uses `prefers-color-scheme` rather than `@custom-variant dark (&:is(.dark *))`, hex rather than oklch, and defines no `--chart-1..5`. CLAUDE.md names this exact shape as what silently keeps chart colours light in dark mode. Also `body { font-family: Arial }` overrides both Geist fonts the layout fetches. Phase 2 UI scope, but it is a prerequisite, not a nicety.
- **Signup-disable ordering trap (Phase 3).** Sign in once with your own Google account *before* disabling "Allow new users to sign up", or you lock yourself out of your own app.
- **No automated gate verifies that the numbers are right.** Nothing checks that Tuesday's cardio shows up under Tuesday. Once a week, compare what the app says against what you remember doing — this is part of the phase-verification ritual for Phases 5 and 6, not a backlog item.
- **Unresolved: Next 16 read-your-writes API** (`updateTag` vs `refresh` vs `revalidatePath`). 30 focused minutes in Phase 5, answered inside the `mutation()` wrapper.
- **Unresolved: Recharts 3 ↔ shadcn chart selector drift.** Expected 30-minute verification pass in Phase 8 with a phone in hand, in both themes.
- Phase 01-01 Task 2 blocking checkpoint: developer must run 'vercel login' (CLI not yet installed), confirm 'gh auth status' (already passing), and populate .env.local with SUPABASE_ACCESS_TOKEN, SUPABASE_ORG_ID, UPTIMEROBOT_API_KEY (D-01). Local node was switched to v24.24.0 via nvm for this shell but the switch is shell-scoped and must be repeated by the developer in their own terminal before running later CLI commands.
- **RESOLVED 2026-12-30: Phase 01-03 Task 3 complete.** Developer authenticated to Vercel CLI (`npx vercel whoami` → `franktomasello`) between sessions, unblocking this task. `vercel link --yes` created and linked `franktomasellos-projects/macroweek` and auto-connected the GitHub repo; `vercel git connect` confirmed idempotently. `CRON_SECRET` pushed to `production` non-interactively via piped stdin (value never printed). `vercel deploy --prod` is live at `https://macroweek-mu.vercel.app`. Authenticated curl returned `nodeVersion: v24.24.0`, `region: iad1` (captured for 01-04's Supabase `--region` match); unauthenticated curl returned 401 from the route's own bearer check. `PROD_URL` appended to `.env.local`. Plan 01-03 is now COMPLETE (3/3); see `01-03-SUMMARY.md`. One residual observation (not blocking): `vercel project ls` still shows the project's "Node Version" metadata column as `26.x` despite the live function correctly running `v24.24.0` — likely a dashboard-only field, flagged for later verification passes.
- Phase 01-04 Task 2 executed OUT OF ORDER, ahead of Task 1 (commit 3707aa1): wrote `supabase/migrations/0001_keep_alive.sql` (RLS enabled immediately after create table, zero policies, revoke all from anon/authenticated), `src/lib/supabase/admin.ts` (sanctioned secret-key module, `import "server-only"` literal first line, sole importer is the keep-alive route), and extended `src/app/api/keep-alive/route.ts` (bearer check preserved, upsert gated behind it, `ok: !error` folded into the response). This was safe because all three files read `NEXT_PUBLIC_SUPABASE_URL`/`SUPABASE_SECRET_KEY` from `process.env` at runtime only — no live credential or cloud project was needed to write, lint, typecheck, or build them. `npm run build`, `npm run lint`, and `npm run typecheck` all pass. Added `server-only` as a new npm dependency (Task 2 required it; not previously installed).
- Phase 01-04 Tasks 1 and 3 BLOCKED: both need `SUPABASE_ACCESS_TOKEN` and `SUPABASE_ORG_ID`, which are present in `.env.local` as empty placeholders only (same D-01 checkpoint noted under 01-01 Task 2 above — still unresolved). Task 1 creates/links the live Supabase project (`supabase projects create`, `supabase link`); Task 3 pushes migration 001 to that live project and pushes remaining secrets to Vercel. Neither can run without the developer populating those two values. Resume: developer populates `SUPABASE_ACCESS_TOKEN` and `SUPABASE_ORG_ID` in `.env.local` (Supabase Dashboard -> Account -> Access Tokens; Dashboard -> Organization settings), then re-invoke the executor for 01-04 Tasks 1 and 3 in order (Task 1 before Task 3 — Task 2 is already done).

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
2. Vercel Hobby runtime-log retention is short — `vercel logs` returned **zero**
   matching entries for the 07:41 invocation when queried ~8h later.

So neither the DB nor Vercel can answer "has it run twice?" after the fact. The
table above is the only durable record. A `ping_count` column would make this
self-verifying, but that needs migration `0002`, and the remote migration ledger
is currently broken (see Blockers/Concerns, WR-06) — adding a migration before
reconciling would compound that. Revisit once the ledger is repaired.

**Check-back procedure (2027-01-01, after 08:00 UTC):** query
`select pinged_at from public.keep_alive;` — if the date has advanced to
2027-01-01 with a ~07:0x time, append it as run 2 and criterion 3's cron half is
satisfied. The independent-uptime-monitor half still needs 01-05 Task 2.

## Session Continuity

Last session: 2026-12-30T16:12:09.593Z
Stopped at: Phase 01-03: Task 3 complete (link, connect, push CRON_SECRET, deploy). Plan 01-03 is now COMPLETE (3/3). Region captured as iad1, nodeVersion v24.24.0. Still blocked: 01-01 Task 2 needs vercel login (now resolved this session) + Supabase/UptimeRobot creds; 01-04 Tasks 1/3 need SUPABASE_ACCESS_TOKEN/SUPABASE_ORG_ID; 01-05 Tasks 2/3 need UPTIMEROBOT_API_KEY.
Resume file: None
