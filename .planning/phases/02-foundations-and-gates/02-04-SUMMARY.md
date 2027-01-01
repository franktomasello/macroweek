---
phase: 02-foundations-and-gates
plan: 04
subsystem: ui
tags: [shadcn, base-ui, tailwind, next-themes, playwright, github-actions]

requires:
  - phase: 02-foundations-and-gates
    provides: "CI with static, db and gate jobs (02-01, 02-03)"
provides:
  - "26 shadcn base-nova components plus toggle in src/components/ui, at library default sizes"
  - "Light and dark oklch tokens, with training and chart colours; OS theme from the first frame"
  - "New public page; starter SVGs removed"
  - "Playwright in chromium and webkit at 390px, CI job e2e behind gate"
affects: [02-05, 02-06, 02-07, 02-08, every later screen]

tech-stack:
  added: [shadcn 4.24.1, cn 0.5.2, "@base-ui/react 1.10.0", class-variance-authority 0.7.1, tw-animate-css 1.5.0, lucide-react 1.96.0, next-themes 0.4.6, sonner 2.0.8, react-day-picker 10.0.3, date-fns 4.4.0]
  patterns:
    - "Colours are tokens redefined under .dark; no component reads the theme in JavaScript"
    - "Browser tests run against a production build and compare colours with the tokens, not with literals"

key-files:
  created:
    - components.json
    - src/lib/utils.ts
    - src/components/ui/
    - src/components/theme-provider.tsx
    - playwright.config.ts
    - e2e/theme.spec.ts
    - e2e/pages.spec.ts
  modified:
    - package.json
    - package-lock.json
    - src/app/globals.css
    - src/app/layout.tsx
    - src/app/page.tsx
    - eslint.config.mjs
    - .github/workflows/ci.yml
    - CLAUDE.md

key-decisions:
  - "--font-heading maps to the Geist variable, like --font-sans, so card and dialog titles stay Geist"

requirements-completed: []

duration: 22min
completed: 2027-01-01
---

# Phase 2 Plan 04: Theme, component library and browser tests Summary

**The live site is now a MacroWeek page that follows the OS light or dark setting from before hydration, with shadcn components on Base UI installed and a Playwright job feeding `gate`.**

## Performance

- **Duration:** about 22 min for Tasks 2 to 4
- **Completed:** 2027-01-01T17:34Z
- **Tasks:** 4 of 4 (Task 1 was the package review)

## Package approval (Task 1)

The user was shown ten packages with versions and the WebKit download, and replied on 2027-01-01: "approved, install the packages and download WebKit". No files changed, so there is no commit.

Approved: shadcn 4.24.1, cn 0.5.2, @base-ui/react 1.10.0, class-variance-authority 0.7.1, tw-animate-css 1.5.0, lucide-react 1.96.0, next-themes 0.4.6, sonner 2.0.8, react-day-picker 10.0.3, date-fns 4.4.0, with their dependencies; and Playwright WebKit build 2413 (macOS arm64).

Installed: exactly those ten direct packages at those versions. Next, React, TypeScript, Tailwind and Playwright are unchanged. No `tailwind.config` or PostCSS config was added.

## Dependency results (checked before the Task 2 commit)

**1. New lockfile packages: 178 entries, none removed, no version changed.** 128 package names are new to the tree. 19 entries are production, 159 are development only (nearly all under the `shadcn` CLI).

Production (19): @base-ui/react 1.10.0, @base-ui/utils 0.6.0, @date-fns/tz 1.5.0, @floating-ui/core 1.8.1, @floating-ui/dom 1.8.1, @floating-ui/react-dom 2.1.10, @floating-ui/utils 0.2.13, @opentelemetry/api 1.9.1, class-variance-authority 0.7.1, clsx 2.1.1, cn 0.5.2, date-fns 4.4.0, lucide-react 1.96.0, next-themes 0.4.6, react-day-picker 10.0.3, reselect 5.4.0, sonner 2.0.8, tw-animate-css 1.5.0, use-sync-external-store 1.7.0.

Three packages already in the tree (@babel/runtime, @types/react, csstype) are no longer marked development only.

Among the development entries worth knowing about: `@dotenvx/dotenvx` 1.75.1, `@modelcontextprotocol/server` 2.6.0, `systeminformation` 5.33.40, `undici` 7.30.5, and an older nested `cn` 0.2.6. All arrive with the CLI; the full list is the lockfile diff of `968ce76`.

**2. New entries with `hasInstallScript`: none.** No entry in the resulting lockfile has it.

**3. `npm audit`: 8 moderate before, 9 moderate after, 0 high or critical.** The one new finding is `@ts-morph/common` (moderate, development only, through `shadcn`), from the same `minimatch` advisories. Nothing new ships to the browser or server.

## CI runs

| Run | Commit | Result |
|-----|--------|--------|
| [ci/e2e](https://github.com/franktomasello/macroweek/actions/runs/53173415169) | `f826036` (branch deleted) | `static`, `db`, `e2e`, `gate` success; e2e 18 passed |
| [main](https://github.com/franktomasello/macroweek/actions/runs/53173677501) | `f826036` | `static`, `db`, `e2e`, `gate` success |

Vercel served `f826036` at https://macroweek-mu.vercel.app with "There is nothing to use here yet."

## Task Commits

1. **Task 2, component library:** `968ce76` (feat)
2. **Task 3, theme and public page:** `2392376` (feat)
3. **Task 4, browser tests and e2e job:** `f826036` (test)

## Seen to fail

Run locally in chromium and webkit with the tests committed. `git diff --quiet -- src` passed after each restore.

**Break 1, no ThemeProvider and no viewport export (8 failed):**
- `is dark before hydration when the OS is dark`
- `declares both colour schemes to the browser`
- `follows the OS from light to dark without a reload`
- `follows the OS from dark to light without a reload`

**Break 2, `forcedTheme="dark"` (6 failed):**
- `is light before hydration when the OS is light`
- `follows the OS from light to dark without a reload`
- `follows the OS from dark to light without a reload`

**Break 3, changed text, a link and a 500px element (8 failed):**
- `the public page says MacroWeek is still being built`
- `the public page has no link, button or image`
- `the public page does not scroll sideways at 390px`
- `the public page does not scroll sideways at 360px`

## Other checks

- All 18 tests pass locally in both engines; lint, typecheck, unit tests, gates and build pass.
- The live page was loaded in both engines and both schemes: Geist, token backgrounds, no console errors.
- Lockfile `resolved` URLs outside registry.npmjs.org: 0.

## Deviations from Plan

**1. [Approval scope] Only WebKit was downloaded**
- The plan says `npx playwright install chromium webkit`. The approval covered WebKit only and Chromium 1260 was present, so `npx playwright install webkit` ran, with `PLAYWRIGHT_SKIP_BROWSER_GC=1` so that no older browser was removed.

**2. [Rule 2 - Security] Lockfile check in the e2e job**
- Same `--only=lockfile` step before `npm ci` as `static` and `db`.

**3. Small additions**
- The theme tests also check that scripts were really aborted and that the two background tokens differ, so they cannot pass on an unstyled page.

**Total deviations:** 3, none changing scope.

## Not verified

- The real iPhone check (cold load in dark, OS flip) is plan 02-08. APP-02 stays open.
- No component has been rendered yet, so none has been checked visually or for size.
- `gate` was not seen red in CI for a failing browser test, and the report upload on failure has never run.
- "No flash" is tested with scripts blocked, not by watching paint on a slow connection.

## Next Phase Readiness

- Components are as generated: 32px controls, orange `primary` on selected states, `text-xs` in places. The UI-SPEC component contract is still to apply.
- `sonner.tsx` now passes no `theme`, so Sonner uses its light defaults. Colours set through `--normal-*` follow the tokens; description and action colours will likely need `!` utilities. Check in dark mode once a toast can be raised.
- `shadcn` is a development dependency that `globals.css` imports, so builds need development dependencies installed.
- Playwright reuses a server already on port 3000 outside CI. Stop a stale `next start` before testing changes.
- `gate` does not block releases until plan 02-07.

---
*Phase: 02-foundations-and-gates*
*Completed: 2027-01-01*

## Self-Check: PASSED

The listed files exist and commits `968ce76`, `2392376` and `f826036` are on `origin/main`. The Task 4 verify command exited 0. `ci/e2e` is gone locally and on origin.
