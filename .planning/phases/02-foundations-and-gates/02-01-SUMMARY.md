---
phase: 02-foundations-and-gates
plan: 01
subsystem: infra
tags: [github-actions, ci, vitest, eslint, typescript-compiler-api, node]

requires:
  - phase: 01-scaffold-and-first-deploy
    provides: ESLint data-layer boundary, Vercel deploy from main, uptime workflow
provides:
  - "scripts/check-gates.mjs: static gates for ROADMAP Phase 2 criterion 5, plus lockfile and gate.needs checks"
  - "CI workflow with a static job and one gate job, seen green on main and red on a proof branch"
  - "Node floor 24.15 declared in engines.node, with .nvmrc 24.24.0 (WR-09)"
affects: [02-02, 02-03, 02-07, every later plan that pushes]

tech-stack:
  added: []
  patterns:
    - "Each gate is an exported function over data with a bad fixture; missing or odd input fails"
    - "gate is the only check Vercel will require; every CI job is listed in gate.needs"

key-files:
  created:
    - scripts/check-gates.mjs
    - scripts/check-gates.test.ts
    - .github/workflows/ci.yml
  modified:
    - vitest.config.ts
    - package.json
    - package-lock.json
    - .nvmrc
    - CLAUDE.md

key-decisions:
  - "The dynamic-import gate rejects admin.ts inside src/lib/db and src/lib/supabase, following CLAUDE.md and eslint.config.mjs rather than the plan's wording"

requirements-completed: []

completed: 2027-01-01
---

# Phase 2 Plan 01: Static gates and CI Summary

**A push now runs lockfile, date, boundary, Node and lint/type/test checks in GitHub Actions, ending in one `gate` check that has been seen both green and red.**

## Performance

- **Started:** 2027-01-01T16:49:53Z
- **Completed:** about 2027-01-01T16:58Z
- **Tasks:** 2 of 2
- **Files:** 8

## CI runs

| Run | Commit | Result |
|-----|--------|--------|
| [main](https://github.com/franktomasello/macroweek/actions/runs/53169103695) | `26c3722` | `static` success, `gate` success |
| [proof/ci-red](https://github.com/franktomasello/macroweek/actions/runs/53169189993) | `d595793` (branch deleted) | `static` failure (Test step), `gate` failure |

## Task Commits

1. **Task 1, failing tests:** `e3eb477` (test)
2. **Task 1, gates and Node floor:** `2fbc820` (feat)
3. **Task 2, CI workflow:** `26c3722` (feat)

## Seen to fail

- Tests before the script existed: `Cannot find module './check-gates.mjs'`.
- `src/gate-proof.ts` with a `weekStartsOn` comment: `::error::src/gate-proof.ts: contains "weekStartsOn"`, exit 1. File removed.
- Lockfile check in a copy with no `node_modules`: exit 0; after changing one URL there, `node_modules/@alloc/quick-lru is not resolved from https://registry.npmjs.org/`, exit 1.
- Temporary job in `ci.yml`: `::error::ci.yml: job unlisted-proof is not listed in gate.needs.`, exit 1. Restored; `git diff --quiet -- .github` passed.
- Proof branch: `AssertionError: expected true to be false`, `1 failed | 52 passed (53)`.
- The other gates (toISOString, dynamic import, ESLint boundary, auth-helpers, engines) were shown bad input through the 52 Vitest cases, not by breaking the repo.

## Other verification

- Local: gates, lint, `next typegen`, typecheck and 52 tests pass; no `resolved` URL outside registry.npmjs.org.
- Production at https://macroweek-mu.vercel.app served `26c3722`, returned 200, and Vercel reported the deployment READY on Node `24.x` (the project setting still says `26.x`; `engines` overrides it).

## Deviations from Plan

**1. [Rule 2 - Security] admin.ts stays off limits to the data layer**
- **Found during:** Task 1
- **Issue:** The plan's behaviour list says `import("@/lib/supabase/admin")` in `src/lib/db` is not reported. CLAUDE.md allows admin.ts exactly one importer, and the ESLint rule forbids it there.
- **Fix:** `checkDynamicImports` mirrors the three ESLint layers. A client import in `src/lib/db` is accepted; an admin import there is reported, with tests.
- **Committed in:** `2fbc820`

**2. [Process] Task 1 is two commits (TDD red, then green)**
- `e3eb477` is on `main` and its test suite fails on its own. It was pushed together with the later commits, so CI never ran it. Skip it when bisecting.

**3. Small additions:** `runGates(root)` is exported so the zero-files rule can be tested, and the CLI rejects unknown arguments.

## Issues Encountered

- `npm run lint` rejected a variable named `module` in the script; renamed before committing.

## Not verified

- `gate` was seen red for a failed job only, not for a cancelled or skipped one.
- Concurrency cancellation was not exercised.
- Whether Vercel built a preview for the proof branch was not checked.

## User Setup Required

None from this plan. The Phase 1 key replacement is still open.

## Next Phase Readiness

- `gate` does not block releases yet; Vercel is told to require it in plan 02-07. Until then a red `main` still deploys.
- New CI jobs go in `gate.needs` as one line, `needs: [a, b]`, with bare two-space job keys.
- Files under `src/`, tests included, must not contain `weekStartsOn`, `@supabase/auth-helpers` or a sliced `toISOString()`. Fixtures for these belong in `scripts/`.
- Vitest runs only `src/**/*.test.{ts,tsx}` and `scripts/**/*.test.ts`, and zero test files is now a failure.
- Change the ESLint boundary layers and `checkDynamicImports` together. Neither it nor the ESLint rule catches a computed `import()` path.
- `npm audit` reports 8 moderate findings (minimatch chain). No dependency was changed here.

---
*Phase: 02-foundations-and-gates*
*Completed: 2027-01-01*

## Self-Check: PASSED

The three created files exist and commits `e3eb477`, `2fbc820` and `26c3722` are on `main`.
