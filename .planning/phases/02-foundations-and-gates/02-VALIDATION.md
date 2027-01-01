---
phase: 2
slug: foundations-and-gates
status: draft
nyquist_compliant: false
wave_0_complete: false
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
| 1 | APP-02 | Dark before hydration, and an OS flip without a reload | e2e | `npx playwright test e2e/theme.spec.ts` | ❌ W0 |
| 2 | — | Same Monday in three time zones at 00:30 and 23:30 | unit | `npm test` | ❌ W0 |
| 2 | — | A `Date` where an `IsoDate` is expected is rejected | typecheck | `npm run typecheck` | ❌ W0 |
| 3 | — | RLS and grants, asserted as each runtime role | pgTAP | `npx supabase test db` | ❌ W0 |
| 3 | — | Broken policy turns CI red, revert turns it green | one-off proof | proof branch, two run URLs | n/a |
| 4 | — | 44px and 48px sizes, overlays, 16px fields, no sideways scroll, `noindex` | e2e | `npx playwright test e2e/touch.spec.ts e2e/pages.spec.ts` | ❌ W0 |
| 5 | — | Each static gate fails on a bad fixture | unit | `npm test` | ❌ W0 |
| 5 | — | Each static gate passes on the repo | static | `node scripts/check-gates.mjs && npm run lint` | ❌ W0 |
| D-12 | — | A failed check does not reach the production URL | one-off proof | failing commit with a visible marker, then revert | n/a |

---

## Per-Task Verification Map

*Filled in once PLAN.md task IDs exist. One row per task.*

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `vitest.config.ts` — set `include` so Vitest ignores `e2e/`; drop `--passWithNoTests` once real tests exist
- [ ] `playwright.config.ts` and `e2e/` — drop `--pass-with-no-tests` once the first spec exists
- [ ] `scripts/check-gates.mjs` and its test, with `semver` as a dev dependency
- [ ] `supabase/config.jsonc` and `supabase/tests/database/`
- [ ] `.github/workflows/ci.yml` with the `gate` job
- [ ] Local WebKit build for Playwright 1.66.1 (`npx playwright install webkit`)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| No light flash on a real phone, and an OS flip | APP-02, criterion 1 | Real network, real Safari paint | UI-SPEC § Verification, by hand, item 1 |
| Focusing a text field does not zoom | Criterion 4 | iOS Safari behaviour that no emulator reproduces | UI-SPEC § Verification, by hand, item 2 |
| Calendar, select and drawer by thumb | Criterion 4, roadmap note | Touch feel and the on-screen keyboard | UI-SPEC § Verification, by hand, items 3 to 5 |
| `gate` is required by Vercel | D-12 | Changes an account setting, so the user does or approves it | RESEARCH § Q1, step 3 |

---

## Known False-Positive Traps

| Trap | Looks like | Guard |
|------|------------|-------|
| Local database grants wider than the live project | pgTAP green, production returns 42501 | `auto_expose_new_tables: false`; assert as each runtime role |
| Time zone never changed | All three runs pass in the same zone | Assert the UTC offset inside the suite; one process per zone |
| Nothing was measured | Touch test green with an unopened overlay | Assert a minimum element count per pass |
| Dialog measured while zooming open | Random failures, or a pass at the wrong moment | Reduced motion and a wait for running animations |
| Skipped job read as success | `gate` green although `db` never ran | `if: always()` and fail on `skipped` |
| Live site checked before the build finished | The marker is absent, so the block looks proven | Check only after Vercel shows the held build as ready |
| Gate script scanned no files | All gates pass | Fail on a zero file count |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
