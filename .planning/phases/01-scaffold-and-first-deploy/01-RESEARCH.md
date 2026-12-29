# Phase 1: Scaffold and first deploy - Research

**Researched:** 2026-12-29
**Domain:** Greenfield Next.js 16 + Supabase provisioning, Vercel deploy, keep-alive cron, RLS-enabled-no-policies security boundary
**Confidence:** HIGH on package versions, DDL/RLS semantics, and Vercel platform mechanics (all independently re-verified live on 2026-12-29, not just inherited from `.planning/research/`). MEDIUM on the three deferred-scope resolutions below (reasoned from research + current docs; no counter-indication found, but never discussed with the developer). LOW on nothing load-bearing — open items are flagged explicitly.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

- **D-01: Token-first, then script.** One upfront interactive block where the developer
  authenticates and collects credentials — `gh auth status`, `vercel login`, a Supabase
  personal access token, and the uptime-monitor API key — after which every remaining
  provisioning step is a scripted, re-runnable command the executor issues and verifies.
  Consequence for the planner: the phase needs an explicit credential-collection task with
  a user checkpoint as an early gate; tasks after it must not assume a browser.
- **D-02: `.env.local` is the single source of secrets.** All collected tokens and keys
  land in `.env.local` (already covered by `.gitignore`'s `.env*.local`), and production
  values are pushed to Vercel from there via `vercel env add`. Constraint: no secret value
  may appear in any planning document, commit message, or task output. `.env.local` is
  never committed and never read into a planning artifact.
- **D-03: GitHub repo is public from day one.** `commit_docs` is on, so `.planning/` is
  public too — deliberate. `gh repo create` is in scope; the repo must be created before
  `vercel git connect`, and no commit in this phase may carry a secret.
- **D-04: Phase closes code-complete; the cron proof is a dated deferred UAT item.**
  Criterion 3 needs 24–48h of wall clock (Hobby cron is daily-granularity and best-effort).
  Everything buildable ships and verifies in one sitting; criterion 3 is recorded as a named
  deferred verification item with a check-back date, satisfied before Phase 2's verification
  gate — not before Phase 2 starts. The `curl` checks are still required — they verify
  criteria 4 (secret guard) and 5 (RLS), not criterion 3.

### Claude's Discretion

- **Region.** Binding constraint: Supabase and Vercel regions must **match** — not which
  region. Derive Supabase's `--region` from the region the Vercel project is actually
  created in (read it back; do not assume a default), and have a task assert agreement.
  Do not hardcode a geography.
- **Uptime monitor.** Default to UptimeRobot's free tier (email signup, no card, 5-minute
  checks). Any free, no-payment-method monitor satisfies criterion 3.

### Deferred Ideas (OUT OF SCOPE for this phase's build, but resolved below as required)

Three gray areas were surfaced in discuss-phase and explicitly left to be resolved from
research: **(1)** local dev database (Docker Supabase stack vs. cloud-only), **(2)**
operational route shape (permanent vs. throwaway, public vs. guarded, table shape, cron
time, `auth.users` canary timing), **(3)** CI scope in this phase vs. Phase 2. All three are
resolved with concrete recommendations in [Resolved Deferred Questions](#resolved-deferred-questions)
below — none required asking the developer; none contradicts a locked decision.

No out-of-scope capabilities were raised in discuss-phase; nothing here expands the phase
boundary.
</user_constraints>

<phase_requirements>
## Phase Requirements

No requirement IDs apply to this phase. Per `REQUIREMENTS.md` Traceability: *"Phase 1
(Scaffold and first deploy) intentionally carries no requirement — it ships a deployed
surface and a correct dependency set, neither of which is a user-observable v1
requirement. Its value is verified by its own success criteria."* The five ROADMAP.md
success criteria (reproduced in Validation Architecture below) are the acceptance surface
for this research instead.
</phase_requirements>

---

## Summary

This phase is **largely transcription and verification**, not discovery — `.planning/research/SUMMARY.md`, `STACK.md`, `PITFALLS.md`, and `ARCHITECTURE.md` already contain the version pins, DDL, RLS policy shape, and Next-16 deltas. This research re-verified every version-sensitive claim live against the npm registry and official Vercel/Supabase docs on 2026-12-29 (same day as the original research, so most pins held — a few moved and are called out below), and closed the three gaps CONTEXT.md explicitly deferred: local dev database, the operational route shape, and CI scope.

**Three corrections to the inherited research, found by re-verification:**
1. **Supabase CLI's `latest` dist-tag is no longer a prerelease.** `npm view supabase dist-tags` now shows `latest: 3.8.0` (stable), not `4.0.0-next.161`. The 4.0 line is still prereleasing separately. Pin **`3.8.0`** (newer stable than the inherited `3.7.0`), or `3.7.0` if determinism matters more than newness — both are genuine stable releases now. [VERIFIED: npm registry, checked 2026-12-29]
2. **Vercel Hobby cron is NOT "one job per project."** Current docs: Hobby allows **100 cron jobs per project**, each restricted to once-per-day scheduling with within-the-hour precision. The inherited research's "Hobby permits one cron job" is stale. Doesn't change this phase's build (one job is all that's needed) but matters if a later phase adds a second. [CITED: vercel.com/docs/schedules/cron-jobs/usage-and-pricing, lastUpdated 2026-11-05]
3. **The Cron Jobs dashboard moved.** It's now under **Observability → Schedules → Cron Jobs**, not a top-level "Cron Jobs" tab. Matters for the verification task that checks ≥2 successful executions. [CITED: vercel.com/docs/schedules/cron-jobs/manage-cron-jobs, lastUpdated 2026-12-11]

**Primary recommendation:** Build one permanent, `CRON_SECRET`-guarded route (`/api/keep-alive`) that does triple duty from the start — reports `process.version` and `process.env.VERCEL_REGION` in its JSON body (criterion 1), performs a genuine `upsert` write to a single-row `keep_alive` table (criterion 3's mechanism), and rejects unauthenticated requests (criterion 4) — rather than a separate throwaway `/api/health` route. This avoids a public information-disclosure surface, avoids building and later deleting a scaffold-only route, and gives the region read-back (Claude's Discretion item) a zero-cost home. Sequence provisioning as: scaffold → first deploy (Vercel defaults to `iad1`/`us-east-1`) → read the region back from the deployed route's own response → create the Supabase project with the matching `--region` → wire the route's Postgres half → cron + uptime monitor last.

---

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| App scaffold, routing, theming shell | Frontend Server (Next.js, SSR) | Browser (hydration) | `create-next-app` output is server-rendered by default; no client state in this phase |
| `process.version` / region reporting | API / Backend (Route Handler) | — | Must read the actual server runtime, not a build-time constant; Route Handlers run server-side with `process` available |
| Node version pin enforcement | Build/CI tooling (`engines.node`, `.nvmrc`) | API / Backend (verified at runtime via the route) | Vercel reads `engines.node` at build time; the running function confirms it at request time — two independent checks of the same fact |
| Keep-alive write | API / Backend (Route Handler, service-role client) | Database (Postgres write target) | Must use the sanctioned `admin.ts` exception — the one place `sb_secret_...` is allowed |
| `CRON_SECRET` guard | API / Backend (Route Handler) | — | Enforced inside the handler, not at the edge/proxy — Vercel Cron sends the header directly to the function |
| RLS enabled, no policies | Database (Postgres, migration 001) | API / Backend (nothing in app code touches `keep_alive` except the admin client) | The entire security property lives in the migration; no app-layer code can weaken or strengthen it |
| Region matching | API / Backend (read-back from deployed function) → Database (Supabase project creation parameter) | — | Region is a provisioning-time fact discoverable only after the Vercel project exists; Supabase project creation consumes it |
| Uptime monitoring | External service (UptimeRobot) | — | Deliberately outside both Vercel and Supabase — the entire point is an independent failure-detection path |
| GitHub repo / CI scaffolding | Build/CI tooling | — | No application tier; purely project-level tooling |

---

## Resolved Deferred Questions

CONTEXT.md's `<deferred>` block named three gray areas as in-scope-but-undiscussed. Resolved below, each with rationale traceable to the canonical research or to re-verified current platform docs.

### 1. Local dev database: cloud-only, not Docker-local, for this phase

**Recommendation:** Point development straight at the cloud Supabase project. Do **not** stand up a local Supabase stack via Docker in this phase, despite Docker being installed.

**Rationale:**
- This phase's own scope is one table (`keep_alive`) with no RLS policies and no application data model yet. A local Postgres stack earns its cost when there's a schema worth iterating against offline, seed data worth loading, or a pgTAP harness worth running locally before CI — none of which exist until Phase 2 (pgTAP harness, first real tables) and Phase 4+ (`seed.sql`, per D5).
- `supabase start` (the local stack) requires `supabase link`-ing to a project first for most meaningful workflows anyway, and the migration here is trivial enough that `supabase db push` directly against the cloud project is simpler and has one fewer moving part for a solo dev in a single sitting.
- **Consequence for the planner:** the primary migration path for this phase is `supabase link --project-ref <ref>` then `supabase db push` (applies `supabase/migrations/*.sql` to the cloud project directly). `supabase db reset` (which wipes and replays against the **local** stack) is not applicable here because there is no local stack running.
- **Revisit in Phase 2**, when the pgTAP harness is built — at that point a local stack (`supabase start` + `supabase db reset` to replay migrations and seed) becomes worth its setup cost because CI needs something to test against, and `supabase test db` runs locally by default.

**Confidence:** MEDIUM — reasoned from the research's own phase-boundary logic (pgTAP harness is explicitly Phase 2 scope per CONTEXT.md, and D5 ties `seed.sql` to later phases), not from an explicit statement that Phase 1 must be cloud-only. No research document recommends a local stack for a single-table keep-alive migration, and the extra setup (Docker Compose bring-up, port management) has a real cost in a one-sitting phase. If the developer disagrees once they see the plan, switching is cheap — the migration SQL file does not change, only the apply command does.

### 2. Operational route shape

**Recommendation, with rationale for each sub-question:**

- **Permanent, not throwaway.** The route must exist permanently anyway as the cron
  target (criterion 3), so there is no "scaffold check to delete later" — build it once,
  correctly, from the start.
- **Guarded, not public.** `process.version` is mild information disclosure (CONTEXT.md's
  own framing) with zero functional benefit to exposing it unauthenticated. Fold the
  version/region report into the **same** `CRON_SECRET`-guarded route that performs the
  keep-alive write, rather than adding a second public `/api/health`. This resolves the
  "public vs guarded" question by making it moot — one guarded route serves criteria 1, 3,
  and 4 together. The separate, genuinely public half of criterion 1 ("a public HTTPS URL
  serves the app") is satisfied by the scaffold's own `/` page, which needs no special
  code.
  - **Sequencing implication:** because `CRON_SECRET` is collected in the D-01 upfront
    credential block, the guarded route can exist and be verified (via an authenticated
    `curl`) **before** the Supabase project exists — ship it with a stub body first
    (`{ nodeVersion, region }` only), then extend the same file to add the Postgres
    `upsert` once Supabase is provisioned. One file, two incremental commits, zero
    redundant surface.
- **`keep_alive` table shape: upsert-one-row, not append-and-prune.** PITFALLS.md's own
  reference snippet already does this (`.upsert({ id: 1, pinged_at: ... })`), and nothing
  in the five success criteria needs a history of pings — criterion 3 is verified via
  Vercel's own Cron Jobs execution log (which already retains history), not by querying
  accumulated rows. Append-and-prune would add a prune job for zero payoff at this stage.
  `id smallint primary key default 1` plus a `check (id = 1)` makes a second row
  structurally impossible, which is cheaper than a prune job and removes an entire failure
  mode.
- **Cron time of day: not load-bearing — pick `0 7 * * *` (07:00 UTC) and move on.** No
  developer timezone is recorded anywhere in `.planning/`, and Hobby's cron precision is
  "sometime within the scheduled UTC hour" regardless of which hour is chosen. `0 7 * * *`
  matches the research's own reference implementation, so there's no reason to deliberate
  further. This is a genuinely free choice, unlike the two Claude's-Discretion items
  CONTEXT.md actually calls out.
- **`auth.users` canary: defer wiring to Phase 3, do not add now.** CONTEXT.md's own
  phrasing settles this: *"it cannot run here — `auth.users` is populated in Phase 3."*
  Wiring `select count(*) from auth.users` into this phase's keep-alive route would either
  always return 0 (meaningless before any sign-in exists) or require importing auth
  concerns into a route whose job is narrowly "prove Postgres is alive." Phase 3 is where
  "sign in once, then disable signups" lands, and the canary belongs immediately next to
  that ordering trap, not upstream of it.

**Confidence:** HIGH on the guard/permanence/table-shape calls (directly supported by
PITFALLS P5's own snippet and the security framing already in CONTEXT.md). MEDIUM on
exact cron hour (genuinely arbitrary, stated as such).

### 3. CI scope in this phase: verify by hand-run scripted command, defer the GitHub Actions file to Phase 2

**Recommendation:** Do **not** create `.github/workflows/ci.yml` in this phase. Verify
criterion 2 (clean `npm ci`, correct `typescript`/`@types/node` resolution) and criterion 4
(secret prefix absent from the client bundle) with scripted, re-runnable **shell commands**
run by hand in this sitting — consistent with D-01's "scripted, re-runnable command the
executor issues and verifies" pattern, which does not require the script to live in CI.

**Rationale:**
- Phase 2's success criterion 5 is explicit: *"CI fails the build on any of: `weekStartsOn`
  anywhere in `src/`, `.toISOString()` followed by `slice`/`split`, a Supabase client
  imported outside `src/lib/db/*`, a deprecated `@supabase/auth-helpers-*` import, or
  `engines.node` disagreeing with `.nvmrc`."` That last item is **the same check** this
  phase's criterion 1 needs. Building a partial CI file now that Phase 2 then has to extend
  with four more greps is strictly worse for a solo dev than writing one coherent
  `ci.yml` once, in the phase that's already scoped to own "the CI gates."
- Nothing in this phase's five success criteria says "CI must verify this" — they say the
  property must be *true*, and D-04 already establishes that hand-run, scripted
  verification is acceptable for this phase's closing checklist.
- **Consequence for the planner:** include explicit verification tasks (not CI-wiring
  tasks) that run: `rm -rf node_modules && npm ci` on a fresh clone, then `npm ls
  typescript @types/node` to confirm resolution to `6.0.3`/`24.x` (never 7.x/26.x), then
  `npm run build`, then a secret-prefix grep against `.next/static/` (target string is
  **`sb_secret_`**, not the legacy `service_role` — this project uses the new key format
  per C12, so PITFALLS.md's grep example needs updating to match).

**Confidence:** MEDIUM — this is a reasonable, defensible call but is the one place a
different ordering (ship a minimal `ci.yml` now covering just two checks) is equally
valid. Flagged in Open Questions below for the planner/developer to confirm if preferred
otherwise.

### `engines.node` ↔ `.nvmrc` agreement semantics (criterion 1)

The comparison is explicitly **not** string equality. Three distinct values exist for "the
Node pin": `.nvmrc`'s `24` (major only), `engines.node`'s `24.x` (semver range), and the
floor `24.15` (Vitest/jsdom's actual requirement, expressible in neither file). Define
"agree" as: **the major version parsed from `.nvmrc` equals the major version that
`engines.node`'s range would accept**, i.e. `parseInt(nvmrcContents) === parseInt(engines.node.replace(/\.x$/, ''))`.
The floor (`24.15`) is a **separate, additional** assertion — not part of the agreement
check — verified independently by confirming the deployed function's `process.version`
(read from the guarded route) is `>= v24.15.0`. A check that conflates "do the files agree"
with "is the floor met" will either falsely fail on a correct `24` / `24.x` pair, or
falsely pass a `24` / `24.x` pair that resolves to `24.0.x` locally. Write two assertions,
not one.

---

## Standard Stack

### Core (re-verified live against npm registry, 2026-12-29)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `next` | `16.5.3` | App Router, Route Handlers, native manifest | Current stable, confirmed `dist-tags.latest = 16.5.3`. [VERIFIED: npm registry] |
| `react`, `react-dom` | `19.3.1` | Required by Next 16 App Router (≥19.2) | [CITED: STACK.md, cross-checked against Next 16 peer requirement] |
| `typescript` | **`6.0.3`** — never `latest` | Type system | `npm view typescript dist-tags` confirms `latest = 7.1.2` right now. `typescript-eslint`/`eslint-config-next` both peer-cap `<6.1.0`. [VERIFIED: npm registry, re-checked 2026-12-29] |
| `@types/node` | **`24.x`** — never `latest` | Node typings matching the runtime | `npm view @types/node dist-tags.latest` confirms `26.6.12` right now — mismatches the pinned Node 24 runtime. [VERIFIED: npm registry] |
| `tailwindcss`, `@tailwindcss/postcss` | `4.3.5` | CSS-first styling | Confirmed current `latest`. [VERIFIED: npm registry] |
| `shadcn` (CLI) | `4.24.1` | Component source generation on Base UI | Confirmed current `latest`. [VERIFIED: npm registry] |
| `@base-ui/react` | `1.10.0` | Headless primitives under shadcn | Confirmed current; repo is `github.com/mui/base-ui` (MUI org), 36.6M downloads/week. [VERIFIED: npm registry + repo + download count] |
| `cn` | `0.5.2` | Class-name merge, shadcn's `clsx`+`tailwind-merge` replacement | 33.7M downloads/week, repo `github.com/shadcn-ui/cn`. [VERIFIED: npm registry + repo + download count] |
| `@supabase/supabase-js` | `2.121.0` | Postgres/Auth client | Confirmed current. [VERIFIED: npm registry] |
| `@supabase/ssr` | `0.12.7` | Cookie-based SSR auth (not used for the admin client — see below) | Confirmed current; required peer `@supabase/supabase-js ^2.114.0` satisfied. [VERIFIED: npm registry] |
| `supabase` (CLI, devDep) | **`3.8.0`** (correction — see Summary) | Migrations + type generation | **Re-verification found the inherited `3.7.0` pin is no longer the newest stable.** `npm view supabase dist-tags` now shows `latest: 3.8.0` (a real stable release, not the `4.0.0-next.161` prerelease the original research found same-day). Either `3.8.0` or `3.7.0` is safe; `3.8.0` is current. [VERIFIED: npm registry, re-checked 2026-12-29 — supersedes STACK.md] |
| Node.js | `24.x`, floor `24.15` | Runtime | Via `engines.node` in `package.json` — Vercel does **not** read `.nvmrc`. Local machine is currently v25.8.2; `.nvmrc` reads `24`. [VERIFIED: local `node -v` + `.nvmrc` contents checked this session] |

### Supporting (install list unchanged from STACK.md — not re-verified individually beyond spot checks below)

`react-hook-form@7.94.0`, `zod@4.6.7`, `@hookform/resolvers@7.0.25`, `sonner@2.0.8`, `next-themes@0.4.6`, `date-fns@4.4.0` (peer-only, not imported by app code — see D1 in SUMMARY.md), `react-day-picker@10.0.3`, `lucide-react@1.95.0`, `recharts@3.8.0` (registry pin; not rendered until Phase 8 but installed with the component set now per the Build Order), `tw-animate-css@1.5.0` (55.7M downloads/week — [VERIFIED: npm registry]), `eslint@10.17.0`, `eslint-config-next@16.5.3`, `typescript-eslint@8.77.0` (**never `latest`** — confirmed still resolves to alpha `8.77.1-alpha.0` [VERIFIED: npm registry, re-checked]), `prettier@3.10.3`, `prettier-plugin-tailwindcss@0.8.1`, `eslint-config-prettier@10.2.0`, `vitest@5.1.2`, `jsdom@31.3.0`, `@vitejs/plugin-react@6.4.0`, `@testing-library/react@16.3.3`, `@testing-library/dom`, `vite-tsconfig-paths`, `@playwright/test@1.66.1`.

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Cloud-only Supabase dev (this phase) | Local Docker Supabase stack | Docker 28.1.1 is installed and would work, but earns its setup cost only once there's a real schema/pgTAP harness to iterate against (Phase 2+). See Resolved Deferred Questions §1. |
| One merged guarded route (`/api/keep-alive`) | Separate public `/api/health` + separate guarded `/api/keep-alive` | A second route is a second unauthenticated surface for zero functional gain — the research explicitly flags `process.version` disclosure as unnecessary. |
| Supabase CLI `3.8.0` | `3.7.0` | Both are genuine stable releases now (correction above). `3.7.0` is what the inherited research verified; `3.8.0` is one patch newer. Either is safe — pick one and pin it exactly, don't take `latest`. |

**Installation:** unchanged from `STACK.md`'s documented sequence — see that file's "Installation" section for the full `npm install` command blocks. The one delta: pin `supabase@3.8.0` (or `3.7.0`) explicitly rather than `supabase@latest`, same reasoning as every other ⚠-marked row in the Version Pin Table.

**Version verification performed this session:**
```bash
npm view next version dist-tags.latest engines
npm view typescript dist-tags        # confirms latest=7.1.2, pin 6.0.3
npm view @types/node dist-tags.latest  # confirms latest=26.6.12, pin 24.x
npm view supabase dist-tags          # CORRECTION: latest=3.8.0 (stable), not a 4.0 prerelease
npm view tailwindcss dist-tags.latest
npm view @base-ui/react dist-tags.latest
npm view typescript-eslint dist-tags # confirms latest=8.77.1-alpha.0, pin 8.77.0
npm view shadcn dist-tags.latest
npm view recharts dist-tags.latest
npm view @supabase/ssr dist-tags.latest
npm view @supabase/supabase-js dist-tags.latest
```
All ran clean against `registry.npmjs.org` on 2026-12-29 (session date). Full output retained in session transcript.

---

## Package Legitimacy Audit

`slopcheck` was attempted via `pip3 install slopcheck` and **failed** — PyPI connection
timed out twice (network-level, not a missing-tool issue) in this sandboxed environment.
Per the graceful-degradation protocol, every package below is formally tagged
**`[ASSUMED]`** rather than `[VERIFIED: npm registry]`, even though version numbers and
registry existence were independently checked with `npm view` (a different claim —
"this version exists" is not "this package is not a supply-chain risk"). The planner
should gate the first `npm install` batch behind a single `checkpoint:human-verify` task
(review `package.json`/`package-lock.json` diff before committing) rather than one
checkpoint per package — thirty-plus individual checkpoints for a stack this
well-established would add friction without adding real signal.

Manual corroborating signal gathered this session (repo URL + weekly downloads via
`registry.npmjs.org` and `api.npmjs.org`) for every package newer than ~2 years old or
with a name generic enough to invite typosquatting:

| Package | Registry | Age (first publish) | Weekly downloads | Source repo | slopcheck | Disposition |
|---------|----------|----------------------|-------------------|--------------|-----------|-------------|
| `cn` | npm | ~4 months (2026-09-02) | 33,749,962 | `github.com/shadcn-ui/cn` | unavailable | `[ASSUMED]` — Approved. Short/generic name but huge adoption + official shadcn org repo. |
| `@base-ui/react` | npm | ~6 months (2026-07-09) | 36,645,025 | `github.com/mui/base-ui` | unavailable | `[ASSUMED]` — Approved. MUI org, massive adoption. |
| `tw-animate-css` | npm | ~6 months (2026-07-08) | 55,699,749 | (shadcn ecosystem) | unavailable | `[ASSUMED]` — Approved. |
| `supabase` (CLI) | npm | multi-year, actively released | 10,471,121 | `github.com/supabase/cli` | unavailable | `[ASSUMED]` — Approved. Official org repo. |
| `next`, `react`, `react-dom`, `typescript`, `tailwindcss`, `eslint`, `prettier`, `vitest`, `zod`, `@playwright/test`, `@supabase/supabase-js`, `@supabase/ssr`, `react-hook-form`, `lucide-react`, `date-fns`, `sonner`, `next-themes` | npm | multi-year, all top-tier ecosystem packages | tens of millions+ each | all official org repos | unavailable | `[ASSUMED]` — Approved, low scrutiny warranted (household-name packages, pre-existing in two independent research passes). |
| `shadcn` (CLI), `typescript-eslint`, `@hookform/resolvers`, `react-day-picker`, `@tailwindcss/postcss`, `eslint-config-next`, `eslint-config-prettier`, `prettier-plugin-tailwindcss`, `@types/node`, `@types/react`, `@types/react-dom`, `jsdom`, `@vitejs/plugin-react`, `@testing-library/react`, `@testing-library/dom`, `vite-tsconfig-paths`, `recharts` | npm | multi-year or official-org-maintained | not individually re-pulled this session | official org / DefinitelyTyped repos | unavailable | `[ASSUMED]` — Approved, consistent with STACK.md's own verification pass. |

**Packages removed due to slopcheck `[SLOP]` verdict:** none — slopcheck did not run, so no
verdict was reached for anyone.
**Packages flagged as suspicious `[SUS]`:** none found by manual corroboration, but
formally none carry a slopcheck pass either. The planner should still add one
`checkpoint:human-verify` before the first `npm install` is committed, per the
degradation protocol.

---

## Architecture Patterns

### System Architecture Diagram

```
Developer (local)                 GitHub (public repo)         Vercel (Hobby)                  Supabase (Free)
──────────────────                ───────────────────         ───────────────                  ────────────────
.env.local (secrets,              gh repo create --public ──▶ vercel git connect
never committed)  ──┐             --source=. --push            │
                     │                                          ▼
                     │                                 vercel deploy / git push ──▶ build (engines.node: "24.x")
                     │                                          │
                     │                                          ▼
                     │                                 Deployed function (Node 24.x)
                     │                                          │
                     │                        GET /api/keep-alive (unauth) ──▶ 401 Unauthorized
                     │                        GET /api/keep-alive (Bearer $CRON_SECRET)
                     │                                          │
                     │                                          ├──▶ reads process.version, process.env.VERCEL_REGION
                     │                                          │     (criterion 1 + region read-back)
                     │                                          │
                     └── admin.ts (sb_secret_…) ────────────────┴──▶ upsert into public.keep_alive  ──▶ Postgres
                                                                        (RLS enabled, NO policies)         │
                                                                                                            ▼
                                                        anon/publishable-key curl ──▶ 200 []  (criterion 5 proof —
                                                        from OUTSIDE the dashboard,                zero rows, not an error)
                                                        bypasses nothing, proves RLS)

vercel.json: { "crons": [{ "path": "/api/keep-alive", "schedule": "0 7 * * *" }] }
                                                                                       ▲
                                                                                       │ daily, best-effort (Hobby)
UptimeRobot (external, free tier) ── 5-min HTTPS check of the public "/" root ────────┘ (independent of Vercel's own cron)
```

### Recommended Project Structure (this phase's slice only — full tree is ARCHITECTURE.md's, Next-15-shaped; apply D0 deltas)

```
macroweek/
├── .nvmrc                          # "24" — unchanged, local/CI only
├── package.json                    # "engines": { "node": "24.x" }
├── vercel.json                     # { "crons": [...] }
├── supabase/
│   ├── config.toml
│   └── migrations/
│       └── 0001_keep_alive.sql     # table + RLS enabled, no policies
├── src/
│   ├── app/
│   │   ├── layout.tsx              # <html suppressHydrationWarning>, ThemeProvider
│   │   ├── globals.css             # @theme tokens, light + .dark, oklch
│   │   ├── page.tsx                # scaffold home — the PUBLIC half of criterion 1
│   │   └── api/
│   │       └── keep-alive/
│   │           └── route.ts        # the ONE operational route (criteria 1, 3, 4)
│   └── lib/
│       └── supabase/
│           └── admin.ts            # import "server-only"; sanctioned secret-key module
└── public/
```

Everything else in ARCHITECTURE.md's full tree (`(auth)`, `(app)`, `lib/db`, `lib/domain`,
etc.) belongs to later phases and should not be scaffolded speculatively now — `create-next-app`'s
defaults plus the two files above are the entire Phase 1 footprint.

### Pattern 1: The sanctioned `admin.ts` exception

**What:** One module holding the service-role (`sb_secret_...`) client, importable by
exactly one file.
**When:** Only for the keep-alive route, in this phase and for the life of the project
unless a future phase escalates a genuine new need (per ARCHITECTURE.md's policy note 6:
"If the app ever needs it, that is a design error to escalate, not a shortcut").
**Example:**
```ts
// src/lib/supabase/admin.ts
// Source: PITFALLS.md P5/P12/D9 pattern, adapted to current key naming (C12)
import "server-only";
import { createClient } from "@supabase/supabase-js";

export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!, // sb_secret_... — NEVER NEXT_PUBLIC_
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}
```
Note: this uses plain `@supabase/supabase-js` `createClient`, **not** `@supabase/ssr`'s
`createServerClient` — the admin client has no cookies/session to manage, so the simpler
constructor is correct and avoids pulling cookie-handling code into a module that should
have the smallest possible surface.

### Pattern 2: The merged operational route

**What:** One `CRON_SECRET`-guarded Route Handler serving criteria 1, 3, and 4 together.
**When:** Built in two commits — stub first (before Supabase exists), extended once
Supabase is provisioned.
**Example:**
```ts
// src/app/api/keep-alive/route.ts
// Source: PITFALLS.md P5 pattern + this research's region/version additions
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic"; // never cached; must run on every invocation

export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response("Unauthorized", { status: 401 });
  }

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("keep_alive")
    .upsert({ id: 1, pinged_at: new Date().toISOString() });

  return Response.json({
    ok: !error,
    nodeVersion: process.version,
    region: process.env.VERCEL_REGION ?? "unknown",
  });
}
```
`export const dynamic = "force-dynamic"` matters specifically here: Vercel's own
troubleshooting docs note that a cached or redirected response does not appear in the
Cron Jobs execution log, which would silently break criterion 3's verification even if
the underlying logic were correct. [CITED: vercel.com/docs/schedules/cron-jobs/manage-cron-jobs]

### Pattern 3: Migration 001 — `keep_alive`

**What:** The first real migration, establishing the RLS-enabled-no-policies pattern
before any application table exists.
**Example:**
```sql
-- supabase/migrations/0001_keep_alive.sql
create table public.keep_alive (
  id smallint primary key default 1,
  pinged_at timestamptz not null default now(),
  constraint keep_alive_single_row check (id = 1)
);

alter table public.keep_alive enable row level security;
-- No policies created, deliberately. RLS enabled + zero policies means every
-- query from anon/authenticated roles returns zero rows, silently, with no
-- error. Only service_role (which bypasses RLS entirely) can read or write
-- this table — exactly the "admin client only" boundary this phase exists to
-- establish. See PITFALLS.md P10's framing of this exact failure-mode-as-feature.

revoke all on public.keep_alive from anon, authenticated;
```
The `check (id = 1)` constraint is this phase's own addition (not in any inherited
document) — it makes a second row structurally impossible, which is strictly cheaper than
building an append-and-prune mechanism nothing in the success criteria asks for.

### Pattern 4: Region read-back, not a hardcoded geography

**What:** Derive Supabase's `--region` flag from the Vercel project's actual deployed
region, discovered after first deploy — never assumed.
**When:** Once, during provisioning, before `supabase projects create` runs.
**Mechanism:**
1. Deploy the stub `/api/keep-alive` route (before Supabase exists) with the version/region
   JSON body shown in Pattern 2.
2. `curl` it with the `CRON_SECRET` bearer token; read `region` from the JSON response.
   This is `process.env.VERCEL_REGION`, the actual runtime region — ground truth, not a
   setting that might be stale. New Vercel projects default to **`iad1`** (Washington,
   D.C.) with no `vercel.json` `regions` key set. [CITED: vercel.com/docs/regions,
   lastUpdated 2026-12-09]
3. Map the Vercel region code to the matching Supabase/AWS region code via the table below.
4. Run `supabase projects create <name> --org-id <org-id> --db-password <pw> --region <mapped>`.

**Vercel region code → Supabase region code** (subset relevant to a US-based default; full
19-region list is in `vercel.com/docs/regions`):

| Vercel code | AWS region (= Supabase `--region` value) | Location |
|---|---|---|
| `iad1` (Vercel's default) | `us-east-1` | Washington, D.C. / N. Virginia |
| `cle1` | `us-east-2` | Cleveland, Ohio |
| `sfo1` | `us-west-1` | San Francisco |
| `pdx1` | `us-west-2` | Portland |
| `fra1` | `eu-central-1` | Frankfurt |
| `cdg1` | `eu-west-3` | Paris |
| `dub1` | `eu-west-1` | Dublin |
| `lhr1` | `eu-west-2` | London |

Since no `vercel.json` region override is planned for this phase, the expected real-world
outcome is `iad1` → `supabase projects create ... --region us-east-1`. The read-back step
exists precisely so this isn't assumed — if the Vercel account's default differs (team
settings can change this), the script picks up the actual value.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Supabase pause prevention | A custom scheduler, GitHub Actions cron, or external ping service as the *primary* mechanism | Vercel Cron (`vercel.json`) as primary, UptimeRobot as backup | Vercel Cron is free, zero-infra, and already inside the deploy pipeline; a second free service is the right belt-and-braces, not the primary |
| Region discovery | Hardcoding a region string based on where the developer thinks they are | Read `process.env.VERCEL_REGION` from the deployed function | The developer's physical location is recorded nowhere in `.planning/`; the deployed function's own env var is ground truth with zero guessing |
| Secret-prefix leak detection | A manual visual scan of `.next/static/` | `grep -r "sb_secret_" .next/static/` as a scripted, re-runnable command | Visual scanning of minified bundles misses matches; grep is exact and automatable per D-01 |
| Node-version/`.nvmrc` agreement | String-equality comparison (`"24" === "24.x"`) | Parse both to integer major version, compare that | String equality fails on every correct configuration (`24` ≠ `24.x` ≠ `24.15`) — see dedicated section above |

**Key insight:** every "don't hand-roll" item in this phase is really the same lesson —
prefer reading a fact back from the system that owns it (Vercel's own region/version env
vars, the registry's own dist-tags) over asserting a fact you believe to be true. This
phase exists specifically to replace three such false-confidence assertions (`.nvmrc`
pins Vercel, `typescript@latest` is safe, `supabase@latest` is stable) with verified ones.

---

## Common Pitfalls

### Pitfall 1: Supabase pauses the project after 7 idle days, no auto-resume (P5)

**What goes wrong:** A recruiter clicks the portfolio link on day 8+ of inactivity and
gets a broken app; restore takes 185–201 seconds of manual dashboard clicking.
**Why it happens:** Supabase's documented policy pauses low-activity free projects;
nothing resumes them automatically.
**How to avoid:** Ship the `CRON_SECRET`-guarded keep-alive route with the **first**
production deploy that has a Supabase project wired up — not as a later hardening task.
**Warning signs:** No entries in Vercel's Cron Jobs execution log after 24h; no uptime
monitor configured as backup.

### Pitfall 2: RLS failures are silent — `[]` looks like "no data," not "blocked" (P10)

**What goes wrong:** A blocked read returns `200 OK` with `[]`. For this phase
specifically, that's the *desired* outcome (criterion 5), but it's easy to mistake a
genuinely broken connection (wrong URL, wrong key, project paused) for a working RLS
boundary, because both produce an empty-looking result.
**How to avoid:** Prove the row *exists* via the admin client (service-role bypasses RLS)
in the same verification pass that proves the publishable-key client gets zero rows — two
assertions, not one. A lone `200 []` from the publishable key proves nothing by itself.
**Warning signs:** Only ever testing with one client (publishable-only or service-role-only).

### Pitfall 3: `engines.node` alone doesn't catch the floor (P13, extended this session)

**What goes wrong:** `engines.node: "24.x"` is satisfied by `24.0.0`, but Vitest 5 + jsdom
31 require `>=24.15`. A build could pass the major-version check and still be below the
floor.
**How to avoid:** Two separate assertions (see the dedicated section above) — major-version
agreement between `.nvmrc` and `engines.node`, AND a floor check against the deployed
function's actual `process.version` via the guarded route.
**Warning signs:** A CI/verification script that only checks `engines.node` exists, never
reading back the actual resolved version.

### Pitfall 4: Cron job response gets cached or redirected and vanishes from logs

**What goes wrong:** The route works when curled directly but shows no entries in the
Cron Jobs execution log, making criterion 3 un-verifiable even though the underlying code
is fine.
**Why it happens:** Vercel's own docs: redirects and cached responses don't appear in
function logs, and `trailingSlash: true` in `next.config.ts` can silently 3xx-redirect
`/api/keep-alive` to `/api/keep-alive/`, which the cron invoker treats as final (no
follow).
**How to avoid:** `export const dynamic = "force-dynamic"` on the route; confirm
`next.config.ts` doesn't enable `trailingSlash`, or add the trailing slash to the cron
`path` in `vercel.json` to match.
**Warning signs:** `curl` to the route works; the Cron Jobs tab under Observability →
Schedules shows no execution history after the scheduled hour has passed.

---

## Code Examples

### `vercel.json` — the cron entry
```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "crons": [{ "path": "/api/keep-alive", "schedule": "0 7 * * *" }]
}
```
Source: PITFALLS.md P5, cron time chosen per Resolved Deferred Questions §2 (not load-bearing).

### Provisioning sequence (scripted, re-runnable — D-01 pattern)
```bash
# 1. GitHub repo — public from day one (D-03), source + push in one command
gh repo create macroweek --public --source=. --remote=origin --push

# 2. First Vercel deploy — creates the project, defaults function region to iad1
vercel link --yes
vercel deploy --prod

# 3. Region read-back (after step 4's stub route is deployed)
curl -s -H "Authorization: Bearer $CRON_SECRET" "https://<deployed-url>/api/keep-alive" \
  | tee /tmp/keepalive-response.json
# inspect .region in the response → map via the Vercel-to-Supabase table above

# 4. Supabase project creation, region matched to step 3's result
export SUPABASE_ACCESS_TOKEN="<personal access token, collected in D-01's block>"
supabase projects create macroweek --org-id <org-id> --db-password "<pw>" --region us-east-1

# 5. Link and push migration 001
supabase link --project-ref <ref>
supabase db push

# 6. Push secrets to Vercel from .env.local — never typed inline, never echoed
vercel env add SUPABASE_SECRET_KEY production < /dev/null   # prompts; value never logged
vercel env add CRON_SECRET production < /dev/null
vercel env add NEXT_PUBLIC_SUPABASE_URL production < /dev/null
vercel env add NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY production < /dev/null
vercel deploy --prod   # redeploy to pick up the new env vars

# 7. UptimeRobot — monitor the public root URL, not the guarded route
#    (free tier, email signup, 5-min checks; create via dashboard or API with
#    the API key collected in D-01's block)
```
Source: this research session, synthesizing `gh repo create` flag behavior, Vercel CLI
docs (`vercel project`/`vercel env`), and Supabase CLI docs (`supabase projects create`),
all independently verified this session.

### Verification commands (criteria 2, 4, 5 — hand-run per Resolved Deferred Questions §3)
```bash
# Criterion 2 — clean install, correct resolution
rm -rf node_modules package-lock.json
npm ci
npm ls typescript @types/node   # must show 6.0.3 and 24.x, never 7.x/26.x

# Criterion 4 — secret prefix absent from the client bundle
npm run build
grep -r "sb_secret_" .next/static/ && echo "LEAK FOUND" || echo "clean"

# Criterion 5 — RLS proof from OUTSIDE the dashboard, with the publishable key only
curl -s "$NEXT_PUBLIC_SUPABASE_URL/rest/v1/keep_alive?select=*" \
  -H "apikey: $NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY" \
  -H "Authorization: Bearer $NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"
# Expect: 200 []  — NOT 401/403 (that would mean the key itself is wrong, not RLS working)

# Criterion 5, other half — prove the row is NOT actually empty (admin client, server-only)
# Run as a one-off Node script importing createAdminClient(), or via `supabase db execute`:
#   select * from keep_alive;
# Must return the id=1 row. Combined with the curl above, this proves RLS is filtering
# real data, not that the table happens to be empty.
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|---------------|--------|
| `.nvmrc` pins the Vercel runtime | `engines.node` in `package.json` is the only thing Vercel reads; `.nvmrc` is local/CI only | Ongoing (confirmed again this session) | The project's stated Node-pin rationale in `PROJECT.md` was already corrected for this in the charter-corrections pass; this phase is where the fix is actually implemented |
| Vercel "Cron Jobs," one job per project on Hobby | "Schedules" (public beta, Nov 2026) will eventually replace Cron Jobs; **current** Hobby limit is 100 cron jobs/project, daily granularity each | Docs updated 2026-11-05/2026-12-11 | Doesn't change this phase's one-job build, but the inherited research's "one job" ceiling claim is now wrong and shouldn't be repeated in plans |
| `supabase@latest` resolves to a `4.0.0-next` prerelease | `supabase@latest` now resolves to `3.8.0`, a genuine stable release | Between original same-day research and this re-verification | Pin `3.8.0` (or `3.7.0`) explicitly either way — the *lesson* (never take `latest` blind) still holds even though the specific danger passed |
| Legacy `anon`/`service_role` JWT key naming in examples | `sb_publishable_...` / `sb_secret_...`, env vars named `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` / `SUPABASE_SECRET_KEY` | Supabase's 2026 key rotation (removal of legacy keys targeted early 2027) | PITFALLS.md's own grep example (`service_role\|SERVICE_ROLE`) is written against the *old* naming — this phase's secret-leak grep must target `sb_secret_` instead |

**Deprecated/outdated:**
- Vercel's legacy "Cron Jobs" feature is marked for eventual migration to "Schedules" — not urgent for this phase (Schedules is still public beta), but worth knowing the dashboard navigation (`Observability → Schedules → Cron Jobs`) reflects the transition already.

---

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Local dev database should be cloud-only, not Docker-local, for this phase | Resolved Deferred Questions §1 | Low — if wrong, the fix is standing up `supabase start` later; no migration SQL changes, only the apply command. Does not block any success criterion either way. |
| A2 | The operational route should be permanent and guarded, merging version/region reporting into the keep-alive route rather than a separate public `/api/health` | Resolved Deferred Questions §2 | Low-medium — if the developer wants a conventionally-named public health-check for external tooling (e.g., a status-page integration) later, a second route can be added without touching this one. Does not violate any locked decision. |
| A3 | CI workflow file (`ci.yml`) should be deferred to Phase 2 rather than partially built now | Resolved Deferred Questions §3 | Low — if wrong, Phase 2 simply inherits a partial file instead of writing one from scratch; no rework of this phase's code, only of where a verification step lives. |
| A4 | Cron schedule `0 7 * * *` (07:00 UTC) | Resolved Deferred Questions §2 | Negligible — explicitly stated as not load-bearing; any daily UTC hour satisfies the criterion. |
| A5 | `keep_alive.id smallint primary key default 1` with `check (id = 1)` is sufficient to enforce single-row-only, rather than append-and-prune | Architecture Patterns, Pattern 3 | Low — if a later phase wants ping history, this is an additive migration (new table), not a breaking change to this one. |

**Note on provenance:** every claim above is `[ASSUMED]` in the sense that it was never
put in front of the developer — but each is reasoned from research documents that
themselves carry HIGH confidence (official docs, live registry checks), not from
training-data recall. None touches a compliance, retention, or security-standard question
where multiple valid interpretations would materially change risk — they are sequencing
and scope calls. Flagged per protocol regardless.

---

## Open Questions (RESOLVED)

> All three were resolved during planning (2026-12-29) and the resolutions are implemented
> by the Phase 1 plan set. Retained here for the decision trail.

1. **Should criterion 2/4 verification be a `ci.yml` file now instead of hand-run commands?**
   — **RESOLVED: defer the CI file to Phase 2**; verify criteria 2 and 4 by hand-run scripted
   commands this sitting. Implemented by Plan 01-05 Task 3. (Softest call in this document.)
   - What we know: Phase 2 owns the full five-grep CI file; this phase's two checks are a
     strict subset of one of those five.
   - What's unclear: whether the developer would rather have *some* CI from commit one
     (even partial) than defer entirely.
   - Recommendation: defer, per Resolved Deferred Questions §3 — but this is the single
     softest call in this document and worth a one-line confirmation in planning.

2. **Exact Supabase org-id and billing-account context.**
   — **RESOLVED: the D-01 credential-collection task explicitly includes a "confirm or create
   a Supabase organization" sub-step**, since `--org-id` is a hard requirement for the scripted
   `projects create` that follows. Implemented by Plan 01-01 Task 2.
   - What we know: `supabase projects create` requires `--org-id`; this is collected during
     the D-01 credential block (the developer's Supabase personal access token implies an
     org already exists or will be created interactively at that point).
   - What's unclear: whether the developer already has a Supabase organization, or whether
     org creation is itself part of the D-01 interactive block.
   - Recommendation: the credential-collection task should explicitly include "confirm or
     create a Supabase organization" as a sub-step, since `--org-id` is a hard requirement
     for the scripted `projects create` command that follows.

3. **UptimeRobot monitor target — public root `/` vs. a dedicated unauthenticated
   status endpoint.**
   — **RESOLVED: point the monitor at the plain public root URL**, sidestepping the unverified
   free-tier custom-header question entirely. Implemented by Plan 01-05 Task 2.
   - What we know: monitoring the guarded `/api/keep-alive` route would require UptimeRobot
     to send a custom `Authorization` header, which the free tier may not support for
     simple HTTP(S) monitors (paid-tier feature in some configurations).
   - What's unclear: current exact free-tier custom-header support (not verified this
     session — low stakes either way since criterion 3 only needs "the URL reports up").
   - Recommendation: point the monitor at the plain public root URL. If the developer
     later wants the monitor to specifically exercise the Supabase connection, a
     dedicated unauthenticated endpoint that returns 200 without touching the database
     (just confirms the app process is alive) would be the right addition — not reusing
     the guarded route.

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | Local build/test, `.nvmrc` target is `24` | ✓ (wrong version) | v25.8.2 installed; `.nvmrc` wants 24 | Developer must `nvm install 24 && nvm use 24` before local `npm ci`/Vitest will satisfy the 24.15 floor — this is an early task, not an assumption, per CONTEXT.md's own code_context |
| `gh` CLI | GitHub repo creation (D-03) | ✓ | 2.103.3 | — |
| Docker | Local Supabase stack (declined this phase, see §1) | ✓ | 28.1.1 | Not used this phase; available if the local-dev decision is revisited |
| `vercel` CLI | Deploy, env vars, region read-back | ✗ | — | Install via `npm install -g vercel` or `npx vercel` (no global install required); no viable fallback — Vercel deploy requires it or the dashboard, and D-01 requires scriptability |
| `supabase` CLI | Project creation, migrations | ✗ | — | Install as devDependency per Version Pin Table (`supabase@3.8.0`); no fallback — dashboard-only schema edits are explicitly called out as an anti-pattern in PITFALLS.md ("local, CI and prod diverge") |
| npm registry access | All package installs | ✓ (confirmed this session — multiple successful `npm view` calls) | — | — |
| PyPI access | `slopcheck` install | ✗ (timed out twice this session) | — | Graceful degradation applied — see Package Legitimacy Audit |

**Missing dependencies with no fallback:** `vercel` CLI, `supabase` CLI — both must be
installed as part of this phase's early tasks (the credential-collection block is the
natural place, since both need `login`/token auth immediately after install).

**Missing dependencies with fallback:** none blocking — the Node version mismatch has a
clear, scripted fallback (`nvm install 24`), and the local-Supabase-stack absence is a
deliberate scope decision, not a gap.

---

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | None with actual test *files* yet — Vitest 5.1.2 + Playwright 1.66.1 are installed per the Version Pin Table (this phase's "in scope" includes "the Version Pin Table applied"), but the first real test suite (the TZ matrix for `week.ts`) is Phase 2 scope. This phase's verification surface is command/curl-based, not Vitest-based. |
| Config file | `vitest.config.ts` created this phase (empty-app config, no test files yet) — see Wave 0 Gaps |
| Quick run command | N/A this phase — no test files exist. The "quick run" equivalent is the hand-run verification block under Code Examples above. |
| Full suite command | N/A this phase |

### Phase Requirements → Test Map

No REQ-IDs apply (see Phase Requirements above). Mapping instead against the five ROADMAP.md success criteria, since those are this phase's acceptance surface:

| Criterion | Behavior | Verification Type | Command | Verifiable this sitting? |
|-----------|----------|--------------------|---------|---------------------------|
| 1 | Public URL serves the app; a route reports `process.version` starting `v24.`, agreeing with `.nvmrc`/`engines.node` | Manual/scripted, authenticated `curl` | `curl -H "Authorization: Bearer $CRON_SECRET" https://<url>/api/keep-alive` → inspect `nodeVersion` field | Yes |
| 2 | `npm ci` clean, `typescript`→6.0.3, `@types/node`→24.x | Scripted shell | `npm ci && npm ls typescript @types/node` | Yes |
| 3 | Keep-alive cron executed ≥2× against production, genuine Postgres write; independent uptime monitor reports up | Dated deferred UAT (D-04) | Vercel dashboard: Observability → Schedules → Cron Jobs → View Logs; UptimeRobot dashboard | **No — explicitly deferred, 24–48h wall clock. See Check-Back Mechanics below.** |
| 4 | Unauthenticated request to keep-alive route rejected; secret prefix absent from bundle | Scripted shell + `curl` | `curl https://<url>/api/keep-alive` (expect 401); `grep -r "sb_secret_" .next/static/` (expect no match) | Yes |
| 5 | Migration 001 applied; RLS enabled, no policies; publishable-key client reads zero rows | Scripted `curl` (publishable key) + admin-client cross-check | See Code Examples' two-part verification block | Yes |

### Sampling Rate

- **Per task commit:** re-run the relevant single command from the table above (e.g., after
  writing `admin.ts`, re-run the criterion-4 unauthenticated-request check; after the
  migration lands, re-run criterion 5's pair).
- **Per wave merge / phase gate:** run the full block under Code Examples' "Verification
  commands" section top to bottom, plus confirm the cron has fired at least once in the
  Vercel dashboard (not yet twice — that's the deferred item).
- **Deferred gate (criterion 3):** see Check-Back Mechanics below — this is a distinct,
  dated re-check, not part of the normal phase-gate sampling.

### False-positive trap: build/typecheck green without a live schema push

**The trap:** `next build` and `tsc --noEmit` validate TypeScript against
`src/lib/types/database.ts` (if/when generated), not against the live Supabase schema.
A build can pass cleanly even if migration 001 was never actually applied to the cloud
project, or if the generated types file is stale relative to what's actually in Postgres.
**Detection for this phase specifically:** this phase has no generated types file yet (no
app code queries `keep_alive` through a typed client — the admin route uses the untyped
`createClient()` directly). The trap becomes live starting Phase 2, once `supabase gen
types typescript` output is committed. **For this phase**, the equivalent false-positive
risk is narrower: `npm run build` can succeed even if `supabase db push` was never run,
because nothing in the Next.js build process touches the live database at all. The only
real proof that migration 001 landed is the criterion-5 `curl` pair above returning the
expected `200 []` / row-exists results — build success proves nothing about schema state,
and the verification checklist must not substitute one for the other.

### Check-Back Mechanics (criterion 3's deferred verification — D-04)

Record, at phase close, a literal dated item:
```
DEFERRED: Criterion 3 (keep-alive cron executed ≥2x in production)
Deployed: <deploy date>
Check back: <deploy date + 48h>
Must be satisfied before: Phase 2's verification gate (/gsd:verify-work for Phase 2)
Verify via: Vercel dashboard → project → Observability → Schedules → Cron Jobs →
            confirm ≥2 successful (2xx) executions with timestamps ≥24h apart;
            UptimeRobot dashboard → confirm monitor status "up" with no reported downtime
            since creation.
```
**What the one-sitting `curl` checks DO prove today:** the route exists, rejects
unauthenticated requests correctly (criterion 4), and performs a genuine Postgres write
when called with the correct secret (the mechanism criterion 3 depends on). **What they
do NOT prove:** that Vercel's own best-effort scheduler actually invoked the route on its
own, twice, unattended — which is the entire point of the criterion (it exists specifically
to catch "the cron silently never fires" — D-04's explicit rationale, rejecting "trust the
schedule" as insufficient). Only the dashboard check-back, after real wall-clock time has
passed, closes this.

### Wave 0 Gaps

- [ ] `vitest.config.ts` — framework install only; no test files needed this phase (first
      real suite is Phase 2's `week.ts` TZ matrix)
- [ ] No `conftest`/shared-fixture equivalent needed — this phase has no test files
- [ ] Framework install: `npm install -D vitest@5.1.2 @vitejs/plugin-react@6.4.0
      jsdom@31.3.0 @testing-library/react@16.3.3 @testing-library/dom
      vite-tsconfig-paths` and `npm install -D @playwright/test@1.66.1 && npx playwright
      install --with-deps chromium` — both per the Version Pin Table, both installed now
      even though unused until later phases (per CONTEXT.md's "the Version Pin Table
      applied" being explicitly in this phase's scope)

---

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-------------------|
| V2 Authentication | No — no user auth exists yet (Phase 3) | — |
| V3 Session Management | No | — |
| V4 Access Control | Yes — the `CRON_SECRET` bearer check is this phase's entire access-control surface | Bearer-token comparison against `process.env.CRON_SECRET`, inside the handler (not at the edge) |
| V5 Input Validation | Minimal this phase — the route takes no user input beyond the auth header | — |
| V6 Cryptography | Yes — secret generation and storage | `CRON_SECRET` should be a high-entropy random string (e.g. `openssl rand -hex 32`), stored only in `.env.local` and Vercel's env store, never in a planning doc or commit (D-02) |
| V9 Communications | Implicit — HTTPS is automatic on Vercel | No action needed; Vercel provisions TLS automatically |
| V14 Configuration | Yes — the entire RLS-enabled-no-policies pattern and the `sb_secret_` key boundary are configuration-as-security | Migration 001's `alter table ... enable row level security` with zero policies; `admin.ts`'s `import "server-only"` + single-importer constraint |

### Known Threat Patterns for this stack (this phase's surface)

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|-----------------------|
| Service-role key reaching the client bundle | Information Disclosure / Elevation of Privilege | `import "server-only"` as `admin.ts`'s literal first line; CI/manual grep for `sb_secret_` in `.next/static/` (criterion 4) |
| Unauthenticated cron-route invocation (anyone finding the URL can trigger a Postgres write) | Spoofing / Tampering | `CRON_SECRET` bearer check, high-entropy value, never logged |
| RLS silently disabled or misconfigured on a new table | Elevation of Privilege (world-writable via the public key) | `alter table ... enable row level security` as literally the first statement after `create table`; verified by the publishable-key `curl` returning `200 []`, not just "it works in the dashboard" (P10's core warning — the SQL editor bypasses RLS entirely and would show the row regardless) |
| Secret value leaking into a planning doc, commit message, or this very research file | Information Disclosure | D-02's constraint, enforced throughout this document — every secret referenced above is a placeholder (`<pw>`, `$CRON_SECRET`) never a literal value |
| Region mismatch increasing latency (not a security issue, but a reliability one relevant to the keep-alive's purpose) | — (not STRIDE) | Region read-back pattern above |

---

## Sources

### Primary (HIGH confidence)

- `npm view` against `registry.npmjs.org`, re-run this session (2026-12-29) for: `next`,
  `typescript`, `@types/node`, `supabase` (CLI — **found the correction above**),
  `tailwindcss`, `@base-ui/react`, `typescript-eslint`, `shadcn`, `recharts`,
  `@supabase/ssr`, `@supabase/supabase-js`, `cn`, `tw-animate-css`.
- `api.npmjs.org/downloads/point/last-week/*` for `cn`, `@base-ui/react`,
  `tw-animate-css`, `supabase` — download-count corroboration for the Package Legitimacy
  Audit, re-run this session.
- https://vercel.com/docs/regions (`lastUpdated: 2026-12-09`) — full region list, AWS
  mapping, `iad1` default confirmation.
- https://vercel.com/docs/functions/configuring-functions/region (`lastUpdated: 2026-12-16`)
  — region configuration mechanics, Hobby single-region limit.
- https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs (`lastUpdated: 2026-12-11`)
  — current cron mechanics, `CRON_SECRET` rotation behavior, logging/redirect pitfalls,
  dashboard navigation (**correction to inherited research's dashboard-location claim**).
- https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing (`lastUpdated: 2026-11-05`)
  — **correction**: Hobby allows 100 cron jobs/project, not 1.
- https://vercel.com/docs/cli/project — `vercel project inspect`/`list` command reference.
- Local environment checks this session: `node -v`, `npm -v`, `gh --version`, `docker
  --version`, `cat .nvmrc`, `cat .gitignore`, `git remote -v`, `git log`.
- `.planning/research/SUMMARY.md`, `STACK.md`, `PITFALLS.md` (P4, P5, P10, P12, P13, P14),
  `ARCHITECTURE.md` — the inherited canonical research, itself HIGH confidence per its own
  Confidence Assessment section (live npm registry + official docs verified 2026-12-29).
- `.planning/PROJECT.md`, `.planning/REQUIREMENTS.md`, `.planning/ROADMAP.md`,
  `.planning/STATE.md`, `.planning/phases/01-scaffold-and-first-deploy/01-CONTEXT.md`,
  `CLAUDE.md` — project-specific locked decisions and constraints.

### Secondary (MEDIUM confidence)

- WebSearch results for `gh repo create` flag behavior (`--source=. --push` combined
  flow) — cross-referenced against the official `gh` CLI manual title match, not fetched
  verbatim from `cli.github.com` this session.
- WebSearch results for `supabase projects create` exact flag syntax
  (`--org-id`/`--db-password`/`--region`) and non-interactive env vars
  (`SUPABASE_ACCESS_TOKEN`) — WebFetch of the primary docs page returned no body content;
  syntax corroborated via search-result excerpts quoting the same docs page, not
  independently re-fetched.
- WebSearch for Supabase `SUPABASE_SECRET_KEY` env var naming convention — cross-verified
  across multiple third-party integration guides agreeing on the same name; not fetched
  from a single canonical Supabase docs page this session.
- UptimeRobot free-tier API/no-card confirmation — WebSearch result summary, not an
  original-source fetch of `uptimerobot.com/pricing`.

### Tertiary (LOW confidence — flagged, none load-bearing)

- Exact UptimeRobot free-tier support for custom `Authorization` headers on simple
  HTTP(S) monitors — not verified this session; resolved by routing around the question
  entirely (monitor the public root, not the guarded route — see Open Questions #3).

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — every version-sensitive claim re-verified live this session
  against `npm view`, not inherited blind from same-day research.
- Architecture: HIGH on the merged-route and RLS-migration patterns (directly supported
  by PITFALLS.md's own reference snippets); MEDIUM on the three Resolved Deferred
  Questions (reasoned, not developer-confirmed — flagged throughout).
- Pitfalls: HIGH — P4/P5/P10/P12/P13 are vendor-documentation-backed in the inherited
  research and re-confirmed current this session; the cron-logging/redirect pitfall (new
  this session) is directly from current official Vercel docs.
- Provisioning mechanics (region read-back, `gh`/`vercel`/`supabase` CLI command shapes):
  MEDIUM-HIGH — Vercel docs fetched and quoted directly; Supabase CLI syntax corroborated
  via search excerpts rather than a direct successful fetch, flagged in Sources.

**Research date:** 2026-12-29
**Valid until:** 7 days for the fast-moving facts (npm `latest` dist-tags, Vercel
Cron/Schedules beta status — these are explicitly the kind of thing that already moved
once today), 30 days for the structural/architectural patterns (RLS semantics, route
design, region mapping) which are not time-sensitive.
