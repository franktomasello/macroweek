---
phase: 2
slug: foundations-and-gates
status: partial
nyquist_compliant: true
wave_0_complete: true
created: 2027-01-01
---

# Phase 2 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.
> Derived from `02-RESEARCH.md` § Validation Architecture.

**Rule for this phase:** a gate that has never failed is not a gate. Every new check must be seen to
fail once on a bad input before it counts as done.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 5.1.2, Playwright 1.66.1, pgTAP through Supabase CLI 3.8.0 |
| **Config file** | `vitest.config.ts` (needs `include`), `playwright.config.ts` (new), `supabase/config.jsonc` (new) |
| **Quick run command** | `node scripts/check-gates.mjs && npm run lint && npm run typecheck && npm test` |
| **Full suite command** | quick run, then `npm run test:e2e`, then `npx supabase db start && npx supabase test db` |
| **Estimated runtime** | Not measured. Research estimates 3 to 6 minutes for browser tests and 2 to 4 for the database in CI |

Until the gate script and the first test file exist, the quick run is `npm run lint && npm run typecheck`.

The database suite needs Docker. The daemon was not running on this machine on 2027-01-01, so CI is the
authoritative run unless it is started.

---

## Sampling Rate

- **After every task commit:** Run the quick run command, plus the one spec the task touches
- **After every plan wave:** Push and require a green `gate` job
- **Before `/gsd:verify-work`:** `gate` green on `main`, both one-off proofs linked, iPhone checks done
- **Max feedback latency:** the quick run, locally. Browser and database suites report through CI

---

## Success Criteria → Verification Map

| # | Requirement | Behaviour | Type | Command | Exists |
|---|-------------|-----------|------|---------|--------|
| 1 | APP-02 | Dark before hydration, and an OS flip without a reload | e2e | `npx playwright test e2e/theme.spec.ts` | ✅ |
| 2 | — | Same Monday in three time zones at 00:30 and 23:30 | unit | `npm test` | ✅ |
| 2 | — | A `Date` where an `IsoDate` is expected is rejected | typecheck | `npm run typecheck` | ✅ |
| 3 | — | RLS and grants, asserted as each runtime role | pgTAP | `npx supabase test db` | ✅ |
| 3 | — | Broken policy turns CI red, revert turns it green | one-off proof | proof branch, two run URLs | n/a |
| 4 | — | 44px and 48px sizes, overlays, 16px fields, no sideways scroll, `noindex` | e2e | `npx playwright test e2e/touch.spec.ts e2e/pages.spec.ts` | ✅ |
| 5 | — | Each static gate fails on a bad fixture | unit | `npm test` | ✅ |
| 5 | — | Each static gate passes on the repo | static | `node scripts/check-gates.mjs && npm run lint` | ✅ |
| D-12 | — | A failed check does not reach the production URL | one-off proof | failing commit with a visible marker, then revert | n/a |

---

## Per-Task Verification Map

*One row per task. Commands that use node or npm start by loading nvm and Node 24 (STATE.md).*

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 02-01-T1 | 02-01 | 1 | crit 5 | T-2-04 | Each gate fails closed | unit | `node scripts/check-gates.mjs && npm test` | ✅ | ✅ |
| 02-01-T2 | 02-01 | 1 | D-12 | T-2-01, T-2-02, T-2-03 | Pinned actions, read-only token, gate red on failure or skip, every job in `gate.needs` | CI | CI run of the pushed commit green, `proof/ci-red` concluded failure, served sha = pushed sha | ✅ | ✅ |
| 02-02-T1 | 02-02 | 2 | crit 2 | T-2-05, T-2-06 | Strict date parsing, zone proven | unit | `npm test` | ✅ | ✅ |
| 02-02-T2 | 02-02 | 2 | crit 2 | T-2-06 | Date and string rejected | typecheck + CI | `npm run typecheck`, then the CI run of the pushed commit | ✅ | ✅ |
| 02-03-T1 | 02-03 | 2 | crit 3 | T-2-07, T-2-08 | Per-role grants and RLS, no live contact | pgTAP (CI) | `db` job of the pushed commit on `main`; `ci/db` deleted | ✅ | ✅ |
| 02-03-T2 | 02-03 | 2 | crit 3 | T-2-09 | Fixture policy and real table both red, off main | one-off proof | `gh run list --branch proof/broken-policy` shows a failure then a success; branch gone; `git log` on `supabase/` clean | n/a | ✅ |
| 02-04-T1 | 02-04 | 3 | — | T-2-SC | Packages approved before install | manual + guard | user's reply; `git diff --quiet HEAD -- package.json package-lock.json` shows nothing installed first | n/a | ✅ |
| 02-04-T2 | 02-04 | 3 | — | T-2-SC, T-2-10 | Approved packages only, clean lockfile | static + build | gates, lint, typecheck, test, build, lockfile grep | ✅ after 02-01 | ✅ |
| 02-04-T3 | 02-04 | 3 | APP-02 | — | Theme tokens and provider in place, no JS theme reads | static + build | gates, lint, typecheck, test, build, greps on `src/` | ✅ after 02-01 | ✅ |
| 02-04-T4 | 02-04 | 3 | APP-02 | T-2-11, T-2-12 | Dark before hydration, flip without reload | e2e | `npm run test:e2e -- --project=chromium`, then the `e2e` job of the pushed commit and the served page | ✅ | ✅ |
| 02-05-T1 | 02-05 | 4 | crit 4 | T-2-13 | 44/48px buttons, noindex and nofollow, no card ring | e2e + typecheck | `npm run test:e2e && npm run typecheck`, card grep | ✅ | ✅ |
| 02-05-T2 | 02-05 | 4 | crit 4 | T-2-13 | 48px fields, 16px text, linked errors | e2e | named tests exist, `npm run test:e2e`, input greps | ✅ after T1 | ✅ |
| 02-05-T3 | 02-05 | 4 | crit 4 | T-2-13 | Choice sizes, selected = foreground | e2e + CI | named tests exist, `npm run test:e2e`, primary grep, then the CI run of the pushed commit | ✅ after T1 | ✅ |
| 02-06-T1 | 02-06 | 5 | crit 4 | T-2-14 | Menu, dialog, sheet, drawer sizes and fit | e2e | named tests exist, `npm run test:e2e`, backdrop grep | ✅ after 02-05 | ✅ |
| 02-06-T2 | 02-06 | 5 | crit 4 | T-2-14 | Calendar sizes and fit, Monday first | e2e | named tests exist, `npm run test:e2e`, `ISOWeek` grep | ✅ after 02-05 | ✅ |
| 02-06-T3 | 02-06 | 5 | crit 4 | T-2-14 | Toast size; colour and text-size rules; screenshots reviewed | e2e + static + visual review | named tests exist, `npm run test:e2e`, sweep greps, CI run and served page of the pushed commit | ✅ after 02-05 | ✅ |
| 02-07-T1 | 02-07 | 6 | D-12 | T-2-17 | Rollback trap documented | static | `grep` on CLAUDE.md | ✅ | ✅ |
| 02-07-T2 | 02-07 | 6 | D-12 | T-2-16 | User consent before setting change and push | manual + guard | user's reply; no marker file, text or commit exists yet | n/a | ✅ |
| 02-07-T3 | 02-07 | 6 | D-12 | T-2-15, T-2-16, T-2-18 | Failing commit held, revert released | one-off proof | proof run failed, revert run passed, served sha = revert or later, page fetched and marker absent | n/a | ✅ |
| 02-08-T1 | 02-08 | 6 | APP-02 | T-2-19 | Live site is current | smoke | served sha = origin/main, then `curl -sf` of both pages | ✅ after 02-06 | ✅ |
| 02-08-T2 | 02-08 | 6 | APP-02, crit 4 | T-2-19 | No flash, no zoom, thumb use | manual + guard | user's answers; `grep` for five recorded results in the summary | n/a | ⬜ |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [x] `vitest.config.ts` — set `include` so Vitest ignores `e2e/`; drop `--passWithNoTests` once real tests exist
- [x] `playwright.config.ts` and `e2e/` — drop `--pass-with-no-tests` once the first spec exists
- [x] `scripts/check-gates.mjs` and its test (no new package)
- [x] `supabase/config.jsonc` and `supabase/tests/database/`
- [x] `.github/workflows/ci.yml` with the `gate` job
- [x] Local WebKit build for Playwright 1.66.1 (`npx playwright install webkit`)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| No light flash on a real phone, and an OS flip | APP-02, criterion 1 | Real network, real Safari paint | UI-SPEC § Verification, by hand, item 1 |
| Focusing a text field does not zoom | Criterion 4 | iOS Safari behaviour that no emulator reproduces | UI-SPEC § Verification, by hand, item 2 |
| Calendar, select and drawer by thumb | Criterion 4, roadmap note | Touch feel and the on-screen keyboard | UI-SPEC § Verification, by hand, items 3 to 5 |
| New packages come from the expected publishers | — | No package checker could be run | 02-04 Task 1 |
| `gate` is required by Vercel | D-12 | Changes an account setting, so the user does or approves it | RESEARCH § Q1, step 3 |

---

## Known False-Positive Traps

| Trap | Looks like | Guard |
|------|------------|-------|
| Local database grants wider than the live project | pgTAP green, production returns 42501 | `auto_expose_new_tables: false`; assert as each runtime role |
| Time zone never changed | All three runs pass in the same zone | Assert the UTC offset inside the suite; one process per zone |
| Nothing was measured | Touch test green with an unopened overlay | Assert a minimum element count per pass |
| Overlay checked with page scroll | Always green, because fixed overlays never widen the page | Measure the overlay's own box |
| Dialog measured while zooming open | Random failures, or a pass at the wrong moment | Reduced motion and a wait for running animations |
| Skipped job read as success | `gate` green although `db` never ran | `if: always()` and fail on `skipped` |
| Live site checked before the build finished | The marker is absent, so the block looks proven | Check only after Vercel shows the held build as ready |
| Gate script scanned no files | All gates pass | Fail on a zero file count |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** pending. Only 02-08-T2, the iPhone checks, is open.
