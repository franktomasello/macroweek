---
phase: 1
slug: scaffold-and-first-deploy
status: approved
nyquist_compliant: true
wave_0_complete: false
created: 2026-12-29
---

> **`nyquist_compliant: true`** — set 2026-12-29 after gsd-plan-checker verified checks 8a–8d
> against all 5 plans: all 14 tasks carry a non-empty `<automated>` verify command, no
> `MISSING` markers, no watch-mode flags, no E2E suites, sampling continuity satisfied.
>
> **`wave_0_complete` stays `false` deliberately.** Wave 0 here is framework-install only
> (no test files this phase), and that install executes in Plan 01-02 Task 2 — which has not
> run yet. Nothing in execute-phase gates on this flag (its only consumers are
> `validate-phase`, which sets it, and `audit-milestone`, whose COMPLIANT verdict separately
> requires all tasks green), so marking it complete pre-execution would assert something
> untrue and buy nothing. The executor flips it.

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.
> Derived from `01-RESEARCH.md` § Validation Architecture.

**Phase-specific caveat:** this phase has **no test files**. Vitest 5.1.2 and Playwright
1.66.1 are installed (the Version Pin Table is in scope), but the first real suite — the TZ
matrix for `week.ts` — is Phase 2. This phase's verification surface is **command/`curl`-based**,
not Vitest-based. Do not treat "no test files" as a Wave 0 gap to be filled with invented tests.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 5.1.2 + Playwright 1.66.1 — installed this phase, **zero test files** (first suite is Phase 2) |
| **Config file** | `vitest.config.ts` — created this phase, empty-app config |
| **Quick run command** | N/A — no test files. Equivalent is the single relevant `curl`/shell check from the criterion map below |
| **Full suite command** | N/A this phase. Equivalent is the full verification block, top to bottom |
| **Estimated runtime** | ~30s for the full command block (network-bound, not compute-bound) |

---

## Sampling Rate

- **After every task commit:** Re-run the relevant single command from the criterion map
  (e.g. after writing `admin.ts`, re-run the criterion-4 unauthenticated-request check;
  after the migration lands, re-run criterion 5's pair).
- **After every plan wave:** Run the full verification block top to bottom, plus confirm the
  cron has fired **at least once** in Vercel → Observability → Schedules → Cron Jobs.
- **Before `/gsd:verify-work`:** Criteria 1, 2, 4, 5 must all be green by command.
- **Deferred gate (criterion 3):** a distinct, dated re-check — **not** part of normal phase-gate
  sampling. See Check-Back Mechanics.
- **Max feedback latency:** ~30 seconds.

---

## Success Criteria → Verification Map

No REQ-IDs apply to this phase (pure foundation — no v1 requirement becomes user-observable).
Mapping instead against the five ROADMAP.md success criteria, which are this phase's actual
acceptance surface.

| # | Behavior | Type | Command | This sitting? |
|---|----------|------|---------|---------------|
| 1 | Public URL serves the app; route reports `process.version` starting `v24.`, agreeing with `.nvmrc` / `engines.node` | scripted `curl` (authenticated) | `curl -H "Authorization: Bearer $CRON_SECRET" https://<url>/api/keep-alive` → inspect `nodeVersion` | ✅ Yes |
| 2 | `npm ci` clean; `typescript`→6.0.3, `@types/node`→24.x | scripted shell | `npm ci && npm ls typescript @types/node` | ✅ Yes |
| 3 | Keep-alive cron executed ≥2× in production with genuine Postgres writes; independent monitor reports up | **dated deferred UAT (D-04)** | Vercel → Observability → Schedules → Cron Jobs → View Logs; UptimeRobot dashboard | ❌ **No — 24–48h wall clock** |
| 4 | Unauthenticated request rejected; secret prefix absent from client bundle | scripted shell + `curl` | `curl https://<url>/api/keep-alive` (expect 401); `grep -r "sb_secret_" .next/static/` (expect no match) | ✅ Yes |
| 5 | Migration 001 applied; RLS **enabled with no policies**; publishable-key client reads zero rows | scripted `curl` + admin cross-check | Criterion-5 `curl` pair — publishable key returns `200 []` **while** the admin client confirms the row exists | ✅ Yes |

---

## Per-Task Verification Map

*Populated by the planner/executor once PLAN.md task IDs exist. One row per task; every task
must map to a command from the criterion table above or declare why it is unverifiable.*

| Task ID | Plan | Wave | Criterion | Threat Ref | Secure Behavior | Test Type | Automated Command | Status |
|---------|------|------|-----------|------------|-----------------|-----------|-------------------|--------|
| 1-01-01 | 01 | 1 | — | T-1-NN / — | {expected secure behavior or "N/A"} | shell | `{command}` | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Known False-Positive Trap

**Build/typecheck green without a live schema push.** `next build` and `tsc --noEmit` never
touch the live database, so `npm run build` succeeds even if `supabase db push` was never run
and migration 001 never landed.

- **This phase:** the trap is narrow — no generated types file exists yet, and the admin route
  uses an untyped `createClient()` directly.
- **Becomes live in Phase 2**, once `supabase gen types typescript` output is committed.
- **The only real proof** migration 001 landed is criterion 5's `curl` pair returning the
  expected `200 []` / row-exists results. **Build success proves nothing about schema state** —
  the verification checklist must never substitute one for the other.

---

## Manual-Only Verifications

| Behavior | Criterion | Why Manual | Test Instructions |
|----------|-----------|------------|-------------------|
| Cron fired ≥2× unattended in production | 3 | Vercel Hobby cron is **daily-granularity and best-effort** — cannot be forced or accelerated; requires real wall-clock time (D-04) | Vercel → project → Observability → Schedules → Cron Jobs → confirm ≥2 successful (2xx) executions with timestamps ≥24h apart |
| Independent uptime monitor reports URL up | 3 | Third-party dashboard, no free API guarantee; monitors the **public root**, not the guarded route (UptimeRobot free-tier custom-header support unverified) | UptimeRobot dashboard → confirm status "up" with no downtime since creation |
| Package legitimacy of ~35 pinned packages | — | `slopcheck` unavailable (PyPI timeout, confirmed twice) — all packages formally tagged `[ASSUMED]` | One `checkpoint:human-verify` before the first `npm install` commit; manual signal (repo URLs, weekly downloads) already gathered for `cn`, `@base-ui/react`, `tw-animate-css`, `supabase` CLI |

---

## Check-Back Mechanics — Criterion 3 (D-04)

Record at phase close as a **literal dated item** (CONTEXT.md § Specific Ideas requires a
concrete date, not "later" — the whole point is that this failure mode is silent):

```
DEFERRED: Criterion 3 (keep-alive cron executed >=2x in production)
Deployed:     <deploy date>
Check back:   <deploy date + 48h>
Must be satisfied before: Phase 2's verification gate (/gsd:verify-work for Phase 2)
Verify via:   Vercel -> project -> Observability -> Schedules -> Cron Jobs ->
              confirm >=2 successful (2xx) executions, timestamps >=24h apart;
              UptimeRobot dashboard -> status "up", no downtime since creation.
```

**What the one-sitting `curl` checks DO prove:** the route exists, correctly rejects
unauthenticated requests (criterion 4), and performs a genuine Postgres write when called
with the correct secret — i.e. the *mechanism* criterion 3 depends on.

**What they do NOT prove:** that Vercel's best-effort scheduler actually invoked the route
*on its own, twice, unattended*. That is the entire point of the criterion — D-04 explicitly
rejected "two authenticated `curl`s + trust the schedule" because a working route is not
evidence the scheduler fires. Only the dated dashboard check-back closes this.

---

## Wave 0 Requirements

- [ ] `vitest.config.ts` — framework config only; **no test files needed this phase**
- [ ] No shared-fixture/`conftest` equivalent needed — no test files exist
- [ ] Framework install (per Version Pin Table, installed now though unused until later phases):
      `npm install -D vitest@5.1.2 @vitejs/plugin-react@6.4.0 jsdom@31.3.0 @testing-library/react@16.3.3 @testing-library/dom vite-tsconfig-paths`
      and `npm install -D @playwright/test@1.66.1 && npx playwright install --with-deps chromium`

---

## Validation Sign-Off

- [ ] Every task maps to a command from the criterion table, or declares why it is unverifiable
- [ ] Sampling continuity: no 3 consecutive tasks without an automated verify
- [ ] Criterion 3 recorded as a dated deferred item with a concrete check-back date
- [ ] Criterion 5 proven by publishable-key `curl`, **not** by the Supabase SQL editor (P10)
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** approved 2026-12-29 (gsd-plan-checker: 0 blockers)
