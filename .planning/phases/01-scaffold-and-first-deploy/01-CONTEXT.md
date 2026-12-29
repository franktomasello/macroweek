# Phase 1: Scaffold and first deploy - Context

**Gathered:** 2026-12-29
**Status:** Ready for planning

<domain>
## Phase Boundary

A live, correctly-pinned public HTTPS URL exists, backed by a Supabase project in the same
region as the Vercel project, with migration 001 (`keep_alive`, RLS **enabled with no
policies**) applied and a `CRON_SECRET`-guarded keep-alive cron performing a genuine
Postgres write.

**In scope:** `create-next-app` scaffold (TS strict, Tailwind, `src/`, App Router), the
Version Pin Table applied, `engines.node` + `.nvmrc`, GitHub repo, Vercel project, Supabase
project, migration 001, `src/lib/supabase/admin.ts`, the keep-alive route, `vercel.json`
cron, a backup uptime monitor, and a route handler reporting `process.version`.

**Not in scope — later phases own these:** the design system, theme tokens, `next-themes`,
44px touch sizes, `src/lib/domain/week.ts`, the branded `IsoDate` type, the pgTAP harness,
and the five CI greps are **Phase 2**. All auth — Google OAuth, `proxy.ts`, the
`profiles` table, closing signup server-side — is **Phase 3**. No v1 requirement becomes
user-observable in this phase.

</domain>

<decisions>
## Implementation Decisions

### Provisioning and external accounts

- **D-01: Token-first, then script.** One upfront interactive block where the developer
  authenticates and collects credentials — `gh auth status`, `vercel login`, a Supabase
  personal access token, and the uptime-monitor API key — after which **every remaining
  provisioning step is a scripted, re-runnable command the executor issues and verifies**.
  Rationale: trades a single unavoidable browser session for a reproducible remainder, so
  the five success criteria are verified by commands rather than by self-report.
  Consequence for the planner: the phase needs an explicit **credential-collection task
  with a user checkpoint** as an early gate; tasks after it must not assume a browser.

- **D-02: `.env.local` is the single source of secrets.** All collected tokens and keys
  land in `.env.local` (already covered by `.gitignore`'s `.env*.local`), and production
  values are pushed to Vercel from there via `vercel env add`. Rationale: one file to
  audit, and it survives across sittings so a resumed phase does not silently lose its
  credentials. Shell-session-only and a secret-manager wrapper were both considered and
  rejected — the first breaks resumability, the second front-loads a dependency before the
  first `create-next-app`.
  **Constraint:** no secret value may appear in any planning document, commit message, or
  task output. `.env.local` is never committed and never read into a planning artifact.

- **D-03: GitHub repo is public from day one.** The portfolio purpose is served from the
  first commit, and a public repo makes the secret-hygiene criteria real rather than
  theoretical. `commit_docs` is on, so **`.planning/` is public too** — accepted
  deliberately: the research and decision trail is the differentiator for a spec-driven
  project, not noise to hide. Rejected: private-until-Phase-10 (delays the only external
  forcing function for clean commits) and public-code-with-planning-excluded (splits
  history across two places and fights the committed-docs workflow).
  Consequence for the planner: `gh repo create` is in scope; the repo must be created
  **before** `vercel git connect`, and no commit in this phase may carry a secret.

- **D-04: Phase closes code-complete; the cron proof is a dated deferred UAT item.**
  Success criterion 3 ("executed successfully against production at least twice") needs
  24–48h of wall clock because Hobby cron is daily-granularity and best-effort, which
  collides with CLAUDE.md's one-sitting rule. Resolution: everything buildable ships and
  verifies in one sitting; criterion 3 is recorded as a **named deferred verification item
  with a check-back date**, to be satisfied **before Phase 2's verification gate** — not
  before Phase 2 starts, so the roadmap does not stall.
  Rejected: proving the route with two authenticated `curl`s and trusting the schedule — a
  working route is not evidence that Vercel's best-effort scheduler actually fires, and
  this criterion exists specifically to catch the dead-portfolio-link risk (P5, risk #5).
  Also rejected: holding the phase open for two days at the very start of the project.
  **Note:** the `curl` checks are still required — they are how criteria 4 (secret guard)
  and 5 (RLS) are verified. They simply do not substitute for criterion 3.

### Claude's Discretion

The developer answered "whatever you think is best" to the remaining provisioning details.
Both are the planner's call:

- **Region.** The binding constraint is that the Supabase and Vercel regions **match**, not
  which region is chosen. Derive Supabase's `--region` from the region the Vercel project
  is actually created in (read it back from the Vercel project rather than assuming a
  default), and have a task assert the two agree. Do not hardcode a geography — the
  developer's location is not recorded anywhere in `.planning/`.
- **Uptime monitor.** Default to **UptimeRobot's free tier** (email signup, no card, 5-minute
  checks) as the independent backup required by criterion 3. Any free monitor that needs no
  payment method satisfies the criterion; the choice is not load-bearing.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Mandatory for every phase (per PROJECT.md "Read before planning any phase")

- `.planning/research/SUMMARY.md` — the authoritative synthesis. Its **Version Pin Table**
  is this phase's install checklist, and its **Build Order § P0** is this phase's task
  inventory. Read this before anything else.
- `.planning/research/SUMMARY.md` § Charter Corrections (C1–C14) — every place the charter
  was wrong. C2 (`.nvmrc` does not pin Vercel), C5 (TypeScript pin) and C11 (Vercel Node
  defaults) are directly load-bearing here.
- `.planning/research/SUMMARY.md` § Resolved Disagreements **D-I, D-J, D9** — the sanctioned
  secret-key exception and the two `create-next-app` prompts answered "No".
- `.planning/research/SUMMARY.md` § Ordering conflicts resolved, item 3 — why the keep-alive
  and migration 001 are in this phase rather than in hardening.
- `CLAUDE.md` — project charter. § Stack (pins), § Database and security (RLS rules),
  § Architecture (the sanctioned `admin.ts` exception and the one-way import chain).

### Phase-specific

- `.planning/research/STACK.md` — concrete config-file contents, install commands, and the
  "what NOT to use" table. The `create-next-app` prompt set and Tailwind v4's CSS-first
  config are new enough that no pre-2026 tutorial matches.
- `.planning/research/PITFALLS.md` **P5** — Supabase's 7-day pause, no auto-resume, 185–201s
  manual restore. The entire rationale for the keep-alive existing in this phase.
- `.planning/research/PITFALLS.md` **P13** — Vercel reads only project settings and
  `engines.node`; new projects default to Node 26.x. The floor is **24.15**, not 24.
- `.planning/research/PITFALLS.md` **P10** — RLS failures are silent and the SQL editor runs
  as superuser, so "it works in the dashboard" proves nothing about criterion 5.
- `.planning/research/ARCHITECTURE.md` — project structure and the `src/lib/supabase/*`
  topology. **Caveat: every code snippet in this file is Next-15-shaped** — apply the Next 16
  deltas in `SUMMARY.md` § D0 before using any of it.
- `.planning/ROADMAP.md` § Phase 1 — goal, the five success criteria, and the phase notes.
- `.planning/PROJECT.md` § Constraints, § Key Decisions — budget ceiling (free tier only),
  the stack pins, and the keep-alive and TypeScript decision rows.

</canonical_refs>

<code_context>
## Existing Code Insights

**Greenfield — there is no application code.** The repo contains `.git`, `.gitignore`,
`.nvmrc`, `CLAUDE.md`, and `.planning/`. Scouting produced environment facts rather than
code patterns:

### Reusable assets

- **`.gitignore` is already correct and complete** for this stack — `.env*.local`, `.vercel`,
  `supabase/.branches`, `supabase/.temp`, `playwright-report/`, `test-results/`, and
  `next-env.d.ts` are all present. Do not regenerate it from `create-next-app`; merge
  anything new rather than overwriting. It is what makes D-02 safe.
- **`.planning/research/` (3,596 lines across 4 documents + SUMMARY)** — the version pins,
  DDL, and config file contents already exist. This phase is largely transcription and
  verification, not discovery.

### Environment facts the planner must account for

- **No git remote exists.** `git log` shows 5 local commits on `main`; `git remote -v` is
  empty. `vercel git connect` cannot run until `gh repo create` has (see D-03).
- **Local Node is v25.8.2** — not 24.x. Nothing in this phase can be verified locally until
  the developer switches (`nvm install 24 && nvm use 24`). This blocks `npm ci` and the
  Vitest Node floor (24.15). Treat it as an early task, not an assumption.
- **`.nvmrc` currently reads `24`**, while `engines.node` will read `24.x`. Criterion 1 asks
  the two to "agree" — the comparison is **not** string equality. The planner must define
  what agreement means (e.g. normalize both to a major version) before writing the check,
  or the gate fails on a correct configuration. The floor of 24.15 is a third value and is
  not expressible in `.nvmrc`'s `24`.
- **`vercel` and `supabase` CLIs are not installed.** `supabase` must be pinned to `3.7.0` as
  a devDependency — npm `latest` is the `4.0.0-next` prerelease.
- **`gh` 2.103.3 and Docker 28.1.1 are installed.** `gh` makes D-03's repo creation scriptable.
  Docker's presence means a local Supabase stack is available if wanted — that decision was
  **not discussed** and is left open (see Deferred).

### Integration points

- `src/lib/supabase/admin.ts` is **established in this phase** as the one sanctioned
  secret-key module: `import "server-only"` as its literal first line, never prefixed
  `NEXT_PUBLIC_`, imported by exactly one file (`app/api/keep-alive/route.ts`). Every later
  phase's Supabase access goes through `server.ts` / `client.ts` / `proxy.ts` instead, and
  Phase 2's `no-restricted-imports` ESLint rule will be written against this boundary.

</code_context>

<specifics>
## Specific Ideas

- The credential-collection block must be a **single** interactive checkpoint, not
  credentials requested piecemeal across the phase (D-01).
- Criterion 3's deferred item needs a **concrete check-back date** written into it, not
  "later" — the whole point of the criterion is that the failure mode is silent.

</specifics>

<deferred>
## Deferred Ideas

Three gray areas were surfaced and **not** discussed. They are Phase 1 scope, not scope
creep — the planner should resolve them from the research documents, or ask:

- **Local dev database** — whether this phase stands up a local Supabase stack via Docker
  (which is installed; it would enable `supabase/seed.sql` and the Phase 2 pgTAP harness
  locally) or points development straight at the cloud project. Determines whether
  `supabase db push` or `supabase db reset` is the primary migration path. Note D5: `seed.sql`
  is **local-development only and never applied to production**.
- **Operational route shape** — whether the `process.version` route of criterion 1 is a
  permanent `/api/health` or a throwaway scaffold check; whether it is public (exposing
  `process.version` is mild information disclosure) or guarded; and the `keep_alive` table
  shape (upsert-one-row vs. append-and-prune), the Hobby cron's time of day, and whether the
  `select count(*) from auth.users` canary from P4 is wired now or in Phase 3 (it cannot
  run here — `auth.users` is populated in Phase 3).
- **CI scope in this phase** — Phase 2 owns "the CI gates", but criterion 2 (clean `npm ci`
  on a fresh clone) and criterion 4 (secret prefix absent from the client bundle) both read
  as CI checks. Open question: ship a minimal workflow now — install, build, the
  `engines.node`↔`.nvmrc` agreement check, and the `.next/static/` secret grep — or defer
  all of it to Phase 2 and verify these two criteria by hand in this sitting.

No out-of-scope capabilities were raised; discussion stayed inside the phase boundary.

</deferred>

---

*Phase: 1-Scaffold and first deploy*
*Context gathered: 2026-12-29*
