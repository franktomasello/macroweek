---
phase: 02-foundations-and-gates
plan: 03
subsystem: database
tags: [supabase, pgtap, row-level-security, grants, github-actions]

requires:
  - phase: 02-foundations-and-gates
    provides: "CI workflow with static and gate jobs (02-01)"
provides:
  - "CI db job: throwaway local database from supabase/migrations, then pgTAP; gate needs it"
  - "supabase/config.jsonc with auto_expose_new_tables false and major_version 17"
  - "keep_alive.test.sql: exact privileges and RLS state of the real table"
  - "rls_harness.test.sql: owner-only policy fixture for later tables to copy"
affects: [02-07, every later migration, Phase 4 tables]

tech-stack:
  added: []
  patterns:
    - "Every grant or policy assertion on behaviour runs under set local role, never as the owner"
    - "New tables get no automatic grants: each migration grants explicitly, service_role included"

key-files:
  created:
    - supabase/config.jsonc
    - supabase/README.md
    - supabase/.gitignore
    - supabase/tests/database/keep_alive.test.sql
    - supabase/tests/database/rls_harness.test.sql
  modified:
    - .github/workflows/ci.yml

key-decisions:
  - "The harness's other-user update takes the row for itself, so a too-wide using clause fails by name instead of aborting the file"

requirements-completed: []

duration: 8min
completed: 2027-01-01
---

# Phase 2 Plan 03: Database permission tests Summary

**CI now builds a throwaway Postgres 17 from the migrations and tests grants and row-level security as the runtime roles, and a deliberately wrong policy and grant were seen to turn it red.**

## Performance

- **Duration:** about 8 min
- **Completed:** 2027-01-01T17:11Z
- **Tasks:** 2 of 2
- **Files:** 6

## Task Commits

1. **Task 1, config, tests and db job:** `1432b7d` (feat), on `main`
2. **Task 2, proof:** `d5f53ce` (break) and `190bab7` (revert), on `proof/broken-policy` only. The branch is deleted; nothing from Task 2 is on `main`.

## CI runs

| Run | Commit | Result |
|-----|--------|--------|
| [ci/db](https://github.com/franktomasello/macroweek/actions/runs/53170405813) | `1432b7d` (branch deleted) | `static`, `db`, `gate` success |
| [main](https://github.com/franktomasello/macroweek/actions/runs/53170608495) | `1432b7d` | `static`, `db`, `gate` success |
| [proof, broken](https://github.com/franktomasello/macroweek/actions/runs/53170812767) | `d5f53ce` | `static` success, `db` failure, `gate` failure |
| [proof, reverted](https://github.com/franktomasello/macroweek/actions/runs/53171004029) | `190bab7` | `static`, `db`, `gate` success |

The `ci/db` log shows `Applying migration 0001_keep_alive.sql...`, both files `ok`, and `Files=2, Tests=13` with `Result: PASS`.

## Broken-policy proof

Two breaks in one commit: the fixture's `using` clause became `(true)`, and `0001_keep_alive.sql` gained `grant select on public.keep_alive to authenticated` plus a permissive policy `proof_read`.

Failing lines from the CI log, real table:

```
supabase/tests/database/keep_alive.test.sql ...
# Failed test 2: "no policies"
#     Extra policies:
#         proof_read
# Failed test 6: "authenticated cannot read"
#       caught: no exception
#       wanted: 42501
# Looks like you failed 2 tests of 9
```

Failing lines from the CI log, harness:

```
supabase/tests/database/rls_harness.test.sql ..
# Failed test 2: "other user sees nothing"
#     Unexpected records:
#         (1)
# Failed test 3: "other user updates nothing"
#     Unexpected records:
#         (1)
# Looks like you failed 2 tests of 4
```

## Deviations from Plan

**1. [Rule 2 - Security] Lockfile check added to the db job**
- **Issue:** `db` runs `npm ci` alongside `static`, so a foreign host in the lockfile would be downloaded from there before `static` rejected it.
- **Fix:** the same `--only=lockfile` step runs before `npm ci`. Committed in `1432b7d`.

**2. [Rule 1 - Bug] Harness update assertion differs from the research draft**
- **Issue:** the draft's `update ... set id = 2` would, under `using (true)`, raise on `with check` and abort the transaction, so the file would not report that assertion or the next one by name.
- **Fix:** the update sets `user_id = auth.uid()`. It returns a row when `using` is too wide, as test 3 above shows.

**3. Smaller changes**
- `keep_alive.test.sql` has 9 assertions, not the draft's 8: the plan text also asks for `anon` insert.
- One stock comment in `config.jsonc` contained `db push`, which the plan's grep forbids. Reworded.
- `supabase init` also wrote `supabase/.gitignore`, committed with the rest. Studio, realtime and storage are left enabled.

## Not verified

- Nothing ran locally against a database: Docker is not running here. CI is the only run.
- Seen to fail: "no policies", "authenticated cannot read", and harness tests 2 and 3. The other assertions (RLS enabled, `anon`, `service_role`, insert denial, forged owner) have only been seen to pass.
- Local grants match the live project by configuration. The live database was not contacted, so they were not compared.
- The Vercel preview for the proof branch was not checked. After the push to `main`, production returned 200 and Vercel reported success for `1432b7d`.

## User Setup Required

None from this plan. The Phase 1 key replacement is still open.

## Next Phase Readiness

- A new table needs explicit grants, to `service_role` too. Without them tests get 42501, as production would. Do not widen a grant just to pass a test.
- Copy the table block and assertions in `rls_harness.test.sql` for each Phase 4 table, and keep `plan(n)` equal to the assertion count.
- WR-06 (empty remote migration ledger) is unchanged. A green `db` job says the migrations apply to an empty database, not that `db push` will work.
- `db` took about 70 s, and `db start` also pulls the realtime, storage and auth images. Disabling realtime and storage might shorten it; not tried.
- `gate` does not block releases until plan 02-07.

## Self-Check: PASSED

The six listed files are tracked at `1432b7d`, which equals `origin/main`. Both plan verify commands exited 0. `ci/db` and `proof/broken-policy` are gone locally and on origin, and only the main worktree remains.
