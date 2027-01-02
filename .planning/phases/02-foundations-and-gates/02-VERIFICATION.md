---
phase: 02-foundations-and-gates
verified: 2027-01-02T06:36:00Z
status: human_needed
score: 37/42 must-haves verified (5 need the iPhone, 0 failed)
overrides_applied: 0
human_verification:
  - test: "Dark start, and following the phone's setting (APP-02). iPhone in Dark, close the Safari tab, open https://macroweek-mu.vercel.app fresh (once on mobile data if possible). Then switch to Light with the page open, go back to Safari, and switch back to Dark"
    expected: "Dark at once with no white flash; the page changes both ways without a reload"
    why_human: "Real Safari paint on a real network. Only emulation has been run"
  - test: "No zoom. Open /dev/components in Safari and tap each text field, including the ones in the Log cardio drawer"
    expected: "The keyboard appears and the page does not zoom in"
    why_human: "WebKit on a Mac never zooms. The 16px font size is the only automated evidence"
  - test: "Calendar. Open it in the Overlays section"
    expected: "Weeks start on Monday; days can be tapped one-handed without hitting a neighbour; all of it is on screen with Safari's toolbars showing"
    why_human: "Thumb use, and real Safari toolbar heights"
  - test: "Select. Open it in the Choices section and scroll over the list"
    expected: "The list opens below its field and the page behind does not move"
    why_human: "iOS touch scrolling. The sample has only three options, so a long list cannot be scrolled"
  - test: "Drawer. Open Log cardio, tap a field, then swipe the drawer down"
    expected: "The focused field stays above the keyboard; swiping down closes the drawer"
    why_human: "No tool here can show the on-screen keyboard. This one has the least evidence"
---

# Phase 2: Foundations and gates Verification Report

**Phase Goal:** Nothing can silently break after this. The Monday rule, the 44px floor, and the theme layer become structural rather than disciplinary
**Verified:** 2027-01-02T06:36Z (2027-01-01 local)
**Status:** human_needed
**Re-verification:** No, initial verification

Everything that can be checked without a physical iPhone holds. Plan 02-08 is open on purpose: it has no summary, and none of its checks is marked passed here. APP-02 stays Pending.

ROADMAP marks this phase `mode: mvp`, but the goal is not in user-story form, so there is no User Flow Coverage table. The goal and success criteria are checked directly.

## How this was checked

- **Local, on HEAD 357fb4d:** `npm run typecheck`, `npm run lint`, `npm run gates` (40 files under `src/`) all exit 0. `npm test`: 141 passed in each of three time zones. `npx playwright test`: 104 passed (Chromium and WebKit). Port 3000 was free afterwards.
- **CI:** run 53260170525 on 0744488 finished with `static`, `db`, `e2e`, `gate` all success. HEAD differs from 0744488 only in four planning documents.
- **Deliberate breaks:** made in a copy under `/private/tmp/claude-501/s/719090496016/scratchpad/copy`, not in the working tree.
- **Live site (read only):** serves 0744488, which contains 7ed3996. Playwright and `curl` against https://macroweek-mu.vercel.app.
- **Not run:** database tests locally (no Docker). They are judged from the SQL and CI logs.

## Goal Achievement

### Roadmap Success Criteria

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 1 | Dark immediately on a dark phone, no flash, follows an OS flip without reload | NEEDS HUMAN | Emulation holds, on the live site too: with all script chunks aborted, `<html>` is `dark` with the dark background in Chromium and WebKit; flipping the emulated scheme light, dark, light changes both without a reload. `e2e/theme.spec.ts` passes. The phone itself is untried |
| 2 | Same Monday in three zones at 00:30 and 23:30; a `Date` fails typecheck | VERIFIED | `npm test` runs `week.test.ts` once per zone and asserts the offset took effect. Break: a Sunday start fails 9 tests in each zone; `TZ=Europe/Paris` fails with "unknown zone". `weekStartOf(new Date())` gives TS2345 |
| 3 | A broken policy turns CI red; the revert turns it green | VERIFIED | Logs re-read. Run 53170812767 (d5f53ce): `db` and `gate` failed on "no policies", "authenticated cannot read", "other user sees nothing", "other user updates nothing". Run 53171004029 (190bab7): all green, 13 tests. The tests were strengthened later: runs 53181566456 and 53181963530 fail by name on the new assertions, and 53259776185 passes 3 files, 18 tests |
| 4 | Every control at least 44px at 390px; focusing an input on a real iPhone does not zoom | NEEDS HUMAN | Size half holds: `e2e/touch.spec.ts` passes, and on the live page 77 visible controls measured, none under 44px, smallest field font 16px, in both engines (overlays are covered by the spec). The iPhone half is untried |
| 5 | CI fails on `weekStartsOn`, sliced `toISOString()`, a Supabase client outside the data layer, auth-helpers, or engines/.nvmrc disagreement | VERIFIED | Each was reintroduced in the copy and `check-gates.mjs` or `eslint` exited 1; both run in the CI `static` job. Static imports and `export * from` are caught by lint (`.ts` and `.js`), `require()` by `no-require-imports`, `import()` by the gate. `.nvmrc` 24, 24.14.0, 25.0.0 and engines `24.x` rejected. Limits listed below |

### Plan Must-Have Truths

| Plan | Truth (short) | Status | Evidence |
|------|---------------|--------|----------|
| 01 | A push to any branch runs CI, failing on the five mistakes | VERIFIED | `ci.yml` is `on: push`; criterion 5 |
| 01 | Each gate seen to fail on bad input and pass on the repo | VERIFIED | `check-gates.test.ts` passes; breaks above; clean repo passes |
| 01 | `gate` turns red on a failed, cancelled or skipped job | VERIFIED | Failure seen (53259250767). Cancelled and skipped are by reading the expression only; never observed |
| 01 | A foreign lockfile host fails before `npm ci` | VERIFIED | Break: one URL changed, `--only=lockfile` exits 1. The step precedes `npm ci` in all three jobs |
| 01 | Node below 24.15 rejected by engines and CI | VERIFIED | `^24.15.0`, `.nvmrc` 24.24.0, break above |
| 01 | A job missing from `gate.needs` fails the gates | VERIFIED | Break: dropped `e2e` from `needs`, gate reports "job e2e is not listed" |
| 02 | Same Monday in three zones | VERIFIED | Criterion 2 |
| 02 | `Date` or bare string fails typecheck | VERIFIED | Four `@ts-expect-error` lines; typecheck passes; Date break gives TS2345 |
| 02 | The run fails if the zone did not take effect | VERIFIED | `TZ=Europe/Paris` break |
| 03 | CI builds a throwaway database and tests grants and RLS per role | VERIFIED | `db` job and three SQL files; `Applying migration 0001_keep_alive.sql` in the log |
| 03 | Broken policy red, revert green | VERIFIED | Criterion 3 |
| 03 | Nothing in the repo or CI links to, pushes to or reads the live project | VERIFIED | Scoped to CI and the test harness: no `link`, `db push` or secrets there. The manual `db:types` script in `package.json` (from Phase 1) does read the live schema when a person runs it; the app's keep-alive route also writes to it by design |
| 03 | Local database grants nothing automatically to API roles | VERIFIED | `auto_expose_new_tables: false`. Not compared with the live project |
| 04 | Dark before app JavaScript, follows a flip (APP-02) | VERIFIED | Emulation, local and live. Real device is 02-08 |
| 04 | Public page says still being built, claims nothing, no orange | VERIFIED | `src/app/page.tsx`; `pages.spec.ts`; no `primary` class |
| 04 | Warm-grey oklch tokens per the UI contract | VERIFIED | `globals.css` matches the UI-SPEC token block |
| 04 | Geist only, radius 0.625rem | VERIFIED | `layout.tsx`, `globals.css`; no `Geist_Mono` or `font-mono` in `src/` |
| 04 | A browser test job feeds the gate | VERIFIED | `needs: [static, db, e2e]` |
| 05 | Controls 44px, primary and fields 48px | VERIFIED | `touch.spec.ts` |
| 05 | Test page unlinked, noindex and nofollow | VERIFIED | No link in `src/`; live meta `noindex, nofollow` |
| 05 | Text fields at least 16px | VERIFIED | Spec and live measurement |
| 05 | Too-small control turns CI red; deleted size fails typecheck | VERIFIED | The spec asserts minimum counts and sizes and runs in CI; `button` has only `default` and `icon` sizes. The seen-red runs in the summary were local and were not repeated |
| 05 | Selected inverted, orange only primary and training, destructive a red outline | VERIFIED | Selected-colour tests in both schemes; grep finds `primary` classes only in `button.tsx` and the test page's colour swatches |
| 05 | Big tabular numbers, small grey labels | VERIFIED | `showcase.tsx` uses `text-3xl font-semibold tabular-nums` |
| 05 | Cards no border or ring; primary hover mixes 10% text colour | VERIFIED | Two tests in `touch.spec.ts` |
| 06 | Overlays and undo toast controls at least 44px | VERIFIED | Per-overlay and toast tests pass |
| 06 | Calendar starts Monday, selected day inverted | VERIFIED | `ISOWeek` set after the prop spread; tests in both schemes |
| 06 | Every installed control and message state on the test page | VERIFIED | Every component file is used there, directly or through another. See gap 1 on two sub-items |
| 06 | Calendar, select and drawer looked at at 390px | VERIFIED | Re-shot on the live site (WebKit, both schemes) and looked at: Monday first, list below its field, drawer on screen. This is not the iPhone check |
| 06 | No orange outside the button, no text under 14px, description links keep text colour on hover | VERIFIED | Greps for `primary`, `text-xs`, `text-[0.x rem]`, orange and amber; `a:hover]:text-foreground` in `field.tsx` and `empty.tsx` |
| 07 | Vercel withholds the live address until `gate` passes | VERIFIED | API read: check `gate`, blocks `deployment-alias`, targets `production`, timeout 1800 |
| 07 | A failing commit was built but never went live | VERIFIED | Run 53259250767 failed at `static` and `gate`. `dpl_FRp6Em8epU7coH14dRppKvnqmSj3` (9954922) is still `READY` / `STAGED`, `aliasAssigned: false`. The 124 seconds of samples in the summary cannot be repeated |
| 07 | After the revert the live address moved by itself | VERIFIED | Run 53259776185 green; 974e128 is `PROMOTED`; its tree equals 2d65b0a. "Without manual help" rests on the summary |
| 07 | The Instant Rollback trap is written down | VERIFIED | `CLAUDE.md` "Releases" |
| 08 | Real iPhone opens dark with no flash and follows a flip | NEEDS HUMAN | Item 1 |
| 08 | Tapping a field on the real iPhone does not zoom | NEEDS HUMAN | Item 2 |
| 08 | Calendar, select and drawer work by thumb | NEEDS HUMAN | Items 3 to 5 |

**Score:** 37/42 verified, 5 need a human, 0 failed (5 roadmap criteria plus 37 plan truths; overlapping ones are counted in both).

### Required Artifacts

`gsd-sdk query verify.artifacts` passes 19 of 19 across plans 02-01 to 02-07. Plan 02-08 declares none.

### Key Link Verification

`verify.key-links` passes some links and reports others as failed because the plans name them in prose, plus one regex escaping miss. Checked by hand:

| Link | Status |
|------|--------|
| `ci.yml` runs `check-gates.mjs` (lockfile before `npm ci`, full run after) | WIRED |
| `vitest.config.ts` includes `scripts/**/*.test.ts` | WIRED |
| `npm test` runs three zones | WIRED |
| `db` job runs `supabase db start` then `supabase test db`; `gate` needs `db` and `e2e` | WIRED |
| `layout.tsx` wraps in `ThemeProvider` | WIRED |
| `page.tsx` imports `showcase`; `touch.spec.ts` visits it; `Toaster` mounted there | WIRED |
| Vercel check to GitHub check `gate` | WIRED (API read and held build) |
| iPhone to `/dev/components` | NEEDS HUMAN |

The app does not import `week.ts` yet. That is expected: no screen shows a date in this phase.

### Requirements Coverage

| Requirement | Plan | Status | Evidence |
|-------------|------|--------|----------|
| APP-02 (follows OS theme, no flash on load) | 02-08 | NEEDS HUMAN | Implementation and emulation hold |

No other requirement is mapped to Phase 2.

### Behavioral Spot-Checks and Probes

The local runs and live checks above. No probe scripts are declared or present.

### Anti-Patterns Found

No TBD, FIXME, XXX, TODO or HACK markers in `src/`, `e2e/`, `scripts/`, `supabase/` or `.github/`. No blockers.

## Gaps Between Claims and Findings

1. The 02-06 summary says every installed control is on the test page. `DropdownMenuCheckboxItem` and `DropdownMenuRadioItem` are exported but not shown there, so no test measures them. Both have `min-h-11` in their classes. Phase-later use should add them to the page.
2. `02-VALIDATION.md` still reads `status: draft`, `wave_0_complete: false`, every task row pending and "Approval: pending", although plans 01 to 07 are done. Bookkeeping only.

## Limits Worth Knowing (not failures)

- A `toISOString()` result stored in a variable and sliced later passes both gates. The 02-01 plan accepted this.
- `src/lib/supabase/*` and the keep-alive route may also import Supabase modules. This follows CLAUDE.md, and is wider than the wording "outside `src/lib/db/*`".
- The release check has been seen to hold a failed run only, not a cancelled one or one that never starts.

## Not Checked

- Anything on a physical iPhone.
- Database tests locally, and the live database.
- The "seen red" component runs in the 02-04 to 02-06 summaries; the review's 18 fixes were not re-audited one by one.
- The release proof was not repeated.
- In `02-HUMAN-UAT.md`, the 14 recorded frames, the 4px gap, the 0px scroll and the swipe-to-close were not re-run.

## Human Verification Required

The five items in the frontmatter, which are the ones in `02-HUMAN-UAT.md`. Record the answers in `02-08-SUMMARY.md`. If check 1 fails, APP-02 stays open.

## Gaps Summary

No blocking gaps. The phase waits on the iPhone checks.

---

_Verified: 2027-01-02T06:36Z_
_Verifier: Claude (gsd-verifier)_

## Added afterwards (2027-01-01)

- `738842e` came after this report. It adds gates and database tests, and changes one comment under `src/`.
  CI is green on it (02-SECURITY.md, Resolution).
- `02-VALIDATION.md` and the claim in `02-06-SUMMARY.md` have been corrected.
