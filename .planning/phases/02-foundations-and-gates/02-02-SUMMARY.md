---
phase: 02-foundations-and-gates
plan: 02
subsystem: testing
tags: [dates, time-zones, typescript-branded-types, vitest, intl]

requires:
  - phase: 02-foundations-and-gates
    provides: "CI workflow with static and gate jobs, and the date gates (02-01)"
provides:
  - "src/lib/domain/week.ts: IsoDate brand and all Monday-start week math"
  - "npm test runs the whole Vitest suite in three time zones"
  - "Compile-time rejection of Date and string where IsoDate is expected"
affects: [week shell and targets, log a day, cardio, reflection, trends, every later test run]

tech-stack:
  added: []
  patterns:
    - "Calendar days are IsoDate strings; untrusted strings enter through isoDate()"
    - "todayIn(timeZone, now) is the only place a real time zone is read"
    - "Type-level tests are *.test-d.ts files checked by npm run typecheck"

key-files:
  created:
    - src/lib/domain/week.ts
    - src/lib/domain/week.test.ts
    - src/lib/domain/week.types.test-d.ts
  modified:
    - package.json
    - CLAUDE.md

key-decisions:
  - "addDays (and so all week math) throws a RangeError instead of returning a malformed date"

requirements-completed: []

duration: 5min
completed: 2027-01-01
---

# Phase 2 Plan 02: Week module Summary

**A dependency-free, UTC-anchored Monday-start week module with a branded `IsoDate`, tested in Los Angeles, UTC and Kiritimati, where passing a `Date` is a build error in CI.**

## Performance

- **Started:** 2027-01-01T16:58:58Z
- **Completed:** about 2027-01-01T17:03Z
- **Tasks:** 2 of 2
- **Files:** 5

## Task Commits

1. **Task 1, week module and three-zone tests:** `7d18e9c` (feat)
2. **Task 2, type-level proof:** `fba4462` (test)

## CI

[Run 53169988033](https://github.com/franktomasello/macroweek/actions/runs/53169988033) for `fba4462`: `static` success, `gate` success. Its Test step ran Vitest three times, 2 files passing each time.

## Seen to fail

- Test written first, before the module existed: the `./week` import did not resolve, `1 failed`, `no tests`.
- `TZ=Europe/Paris`: `unknown zone: Europe/Paris`, `1 failed | 28 passed (29)`.
- `env -u TZ`: `unknown zone: unset`, 3 tests failed.
- `weekStartOf` changed to a Sunday start: `npm test` exit 1, 9 tests failed, for example `expected '2027-01-03' to be '2027-01-04'`. Restored; `git diff` clean.
- `weekStartOf` parameter typed `any`: `week.types.test-d.ts(7,3): error TS2578` and `(9,3)`, exit 2. Restored.

## Other verification

- Local: gates, lint, `next typegen`, typecheck and `npm test` (81 tests per zone) pass; Prettier passes on `src/lib/domain/`.
- `week.ts` has 0 `import` lines and no `toISOString`.

## Deviations from Plan

**1. [Process] No separate failing-test commit for Task 1**
- The TDD flow asks for a red `test` commit first. This run's rule was never to push a commit known to fail, so the test was run red and then committed together with the module in `7d18e9c`.

**2. Small additions beyond the listed behaviour**
- Tests that `todayIn` follows its argument rather than the process zone, and that arithmetic throws past year 9999 or on `NaN`.

No auto-fixes were needed.

## Not verified

- The Seen-to-fail cases were run locally, not in CI.
- The app does not import the module yet, so nothing was checked on the deployed site.

## Next Phase Readiness

- Build dates with `isoDate()` (throws) or `isIsoDate()` (guard). For a URL parameter such as `/week/...`, also check `weekStartOf(d) === d`; `weekDays`, `weekRange` and `addWeeks` assume they are given a Monday and do not check.
- `todayIn` throws on an unknown time zone, so validate a stored profile zone.
- `npm test` is now three chained commands: extra arguments (`npm test -- path`) reach only the last one. For one file, use `TZ=UTC npx vitest run <path>`.
- Running `npx vitest run` with no `TZ`, or with another zone, fails the zone test on purpose.
- Every test file, including jsdom ones, now runs three times in CI.

## Self-Check: PASSED

The three created files exist, commits `7d18e9c` and `fba4462` are on `main`, and `origin/main` matched `fba4462` when verified.
