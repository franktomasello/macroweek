---
phase: 01-scaffold-and-first-deploy
plan: 02
subsystem: infra
tags: [nextjs, typescript, tailwind, vitest, playwright, supabase-js, npm, version-pinning]

# Dependency graph
requires:
  - phase: 01-01
    provides: ".nvmrc (24), .gitignore, .npmrc (local registry override), .env.local scaffold, credential-collection task (still open)"
provides:
  - "Scaffolded Next.js 16.5.3 App Router project at the repo root (src/ dir, TS strict, Tailwind v4, no tailwind.config.js)"
  - "Every version-sensitive dependency this phase's build exercises pinned exactly (no caret) or pinned to a verified-compatible range, per the Version Pin Table"
  - "package.json engines.node: 24.x agreeing with .nvmrc's 24"
  - "Filled-in package.json scripts block (dev/build/start/lint/typecheck/test/test:e2e/db:types) per C13"
  - "vitest.config.ts (empty-app config, jsdom environment, no test files yet)"
  - "CRON_SECRET generated via CSPRNG and appended to .env.local (value never printed/logged/committed)"
  - "CLAUDE.md Commands section filled in with the real eight scripts"
affects: ["01-03", "01-04", "01-05", "02-*"]

# Tech tracking
tech-stack:
  added:
    - "next@16.5.3, react/react-dom@19.3.1"
    - "typescript@6.0.3 (exact pin, no caret)"
    - "@types/node@24.19.5, @types/react@latest, @types/react-dom@latest"
    - "tailwindcss@4.3.5, @tailwindcss/turbopack@4.3.5"
    - "eslint@^9 (resolved 9.39.5), eslint-config-next@16.5.3, typescript-eslint@8.77.0, eslint-config-prettier@10.2.0"
    - "prettier@3.10.3, prettier-plugin-tailwindcss@0.8.1"
    - "@supabase/supabase-js@2.121.0, supabase@3.8.0 (CLI devDep)"
    - "vitest@5.1.2, @vitejs/plugin-react@6.4.0, jsdom@31.3.0, @testing-library/react@16.3.3, @testing-library/dom, vite-tsconfig-paths"
    - "@playwright/test@1.66.1 + chromium browser binary installed locally"
  patterns:
    - "Scaffold-into-sibling-temp-dir-then-merge, to avoid create-next-app refusing a non-empty target directory"
    - "Exact pins (no caret) on any package with a documented upstream peerDependency ceiling (typescript, tailwindcss here); caret ranges reserved for packages with no such ceiling"
    - "Secrets generated via CSPRNG (openssl rand -hex 32) and appended to .env.local via output redirection only — value never captured in any command whose output is printed"

key-files:
  created:
    - package.json
    - package-lock.json
    - tsconfig.json
    - next.config.ts
    - eslint.config.mjs
    - vitest.config.ts
    - src/app/layout.tsx
    - src/app/page.tsx
    - src/app/globals.css
    - public/*.svg
  modified:
    - CLAUDE.md (Commands section filled in)
    - .env.local (CRON_SECRET appended — gitignored, never committed)

key-decisions:
  - "Scaffolded into ../macroweek-scaffold-tmp then merged everything except .git/.gitignore/README.md/AGENTS.md into the repo root, rather than scaffolding in place."
  - "Explicitly passed --no-react-compiler and --no-cache-components to create-next-app rather than relying on omission — create-next-app's own unflagged default for Cache Components is enabled, which would have silently violated D-J (both must be No)."
  - "At the Task 3 human-verify checkpoint, four additional pin corrections were applied on top of the original scaffold: typescript pinned to the exact peer-dependency ceiling (6.0.3, no caret — ^6.0.3 would permit 6.1.0+ and break typescript-eslint/eslint-config-next's documented <6.1.0 cap), eslint downgraded from ^10 to ^9 (resolved 9.39.5) because three of eslint-config-next's bundled plugins — eslint-plugin-import, eslint-plugin-jsx-a11y, eslint-plugin-react — cap at ^9/^9.7 and do not declare ^10 support, and both tailwindcss and @tailwindcss/turbopack bumped from create-next-app's transitive default of 4.3.3 to the CLAUDE.md-pinned 4.3.5."
  - "npm run typecheck requires npm run build to have run at least once first in a fresh clone, because Next 16's ambient LayoutProps/PageProps types are generated into .next/types/ during the build's typegen step, not by tsc alone. This is an operational ordering fact for any future CI script, not a bug in this phase's code."

patterns-established:
  - "Pin exactly (no caret) wherever a documented peerDependency ceiling exists; use caret ranges only where no such ceiling is reachable within the Version Pin Table's stated pin."

requirements-completed: []

# Metrics
duration: ~35min
completed: 2026-12-30
---

# Phase 01 Plan 02: Scaffold Next.js 16 + pin dependencies Summary

**Next.js 16.5.3 App Router scaffold merged into the existing repo with every version-sensitive dependency exactly pinned against its real on-disk peerDependency ceiling (typescript 6.0.3, eslint ^9, tailwindcss 4.3.5), reviewed and approved at a human checkpoint before the first commit.**

## Performance

- **Duration:** ~35 min
- **Tasks:** 3 (Task 1 auto, Task 2 auto, Task 3 checkpoint:human-verify — approved with changes)
- **Files modified:** 16 (committed) + .env.local (gitignored, not committed)

## Accomplishments

- Next.js 16.5.3 scaffolded at the repo root (`src/` App Router, TypeScript strict, Tailwind v4, no `tailwind.config.js`) without disturbing `.git`, the existing `.gitignore` content, `.nvmrc`, or `.planning/`.
- Every package this phase's build exercises pinned per the Version Pin Table, with four pins corrected at the Task 3 review gate against verified on-disk peerDependency evidence rather than assumption.
- `package.json` `engines.node: "24.x"` agrees with `.nvmrc`'s `24`.
- `package.json` scripts filled in per C13: `dev`, `build`, `start`, `lint` (`eslint .`), `typecheck` (`tsc --noEmit`), `test` (`vitest run`), `test:e2e` (`playwright test`), `db:types`.
- `vitest.config.ts` created (empty-app config, jsdom environment, no test files — first real suite is Phase 2's `week.ts` TZ matrix).
- `CRON_SECRET` generated with `openssl rand -hex 32` and appended to `.env.local`; its value was never printed, logged, or committed.
- `CLAUDE.md`'s `## Commands` placeholder replaced with the real eight-script table.
- `npm run lint && npm run typecheck && npm run build` all exit 0 against the fresh scaffold.

## Task Commits

Per this plan's own threat model (T-1-SC), Tasks 1 and 2 deliberately produced **uncommitted** working-tree changes — the plan's design is a single reviewed commit after Task 3's human-verify gate, not per-task commits:

1. **Task 1: Scaffold Next.js 16 into the existing repo** — uncommitted working-tree change (reviewed, then folded into Task 3's commit)
2. **Task 2: Pin dependencies, fill scripts, generate CRON_SECRET** — uncommitted working-tree change (reviewed, then folded into Task 3's commit)
3. **Task 3: Package legitimacy review before first commit** — `988244a` (feat) — approved with changes (four pin corrections applied before commit; see Deviations)

**Plan metadata:** commit recorded below after STATE.md/ROADMAP.md update.

## Files Created/Modified

- `package.json` — Next.js 16 scaffold + every pinned dependency + `engines.node` + filled scripts
- `package-lock.json` — regenerated twice (once after the initial pin set, once after the Task 3 corrections)
- `tsconfig.json`, `next.config.ts`, `eslint.config.mjs` — create-next-app defaults, unmodified beyond the scaffold itself
- `vitest.config.ts` — empty-app Vitest config (react plugin, tsconfig-paths plugin, jsdom environment)
- `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css` — create-next-app's default App Router scaffold (unmodified; the public half of criterion 1)
- `public/*.svg` — create-next-app's default asset set
- `CLAUDE.md` — `## Commands` section filled in with the real eight scripts

## Decisions Made

- Scaffolded into a sibling temp directory (`../macroweek-scaffold-tmp`) and merged files in, rather than scaffolding in place — `create-next-app` refuses/warns on a non-empty target containing files outside its allowlist (`.nvmrc`, `CLAUDE.md`, `.planning/` are all outside it).
- Explicitly passed `--no-react-compiler --no-cache-components` rather than omitting the flags — confirmed by generating once without them that `create-next-app`'s own unflagged default for Cache Components is **enabled** (`cacheComponents: true` appeared in `next.config.ts`), which would have silently violated D-J.
- Excluded `AGENTS.md` from the merge (`--no-agents-md`) since `CLAUDE.md` already serves that role for this project and `AGENTS.md` is not in this plan's file list.
- At the Task 3 checkpoint, applied four pin corrections identified by the orchestrator and independently verified against on-disk `package.json` peerDependency fields before applying:
  - `typescript`: `^6.0.3` → `6.0.3` (exact). Verified `node_modules/typescript-eslint/package.json` and `node_modules/eslint-config-next/package.json` both declare `"typescript": ">=4.8.4 <6.1.0"` — a caret range permits `6.1.0+`, silently breaking that ceiling on any future `npm update`.
  - `eslint`: `^10` → `^9` (resolved `9.39.5`). Verified `eslint-config-next`'s bundled `eslint-plugin-import`, `eslint-plugin-jsx-a11y`, and `eslint-plugin-react` all cap their `eslint` peer at `^9`/`^9.7` with no `^10` entry — `eslint@^10` resolving to `10.17.0` was producing latent (not yet failing) peer-dependency invalidity.
  - `tailwindcss`: `4.3.3` → `4.3.5`; `@tailwindcss/turbopack`: `4.3.3` → `4.3.5`. CLAUDE.md's own Stack table states "Tailwind CSS 4.3.5" explicitly; `4.3.3` had arrived as `create-next-app`'s transitive default, not a deliberate pin, and this phase's stated scope is "the Version Pin Table applied."
  - After applying all four and reinstalling, `npm ls --all 2>&1 | grep -c "invalid:"` dropped from 17 to 6 — the remaining 6 are all the same known/expected complaint (`tsconfck`, an unmaintained transitive dependency of `vite-tsconfig-paths`, declaring a stale `typescript@^5.0.0` peer) and are cosmetic per the orchestrator's own note.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] `create-next-app`'s unflagged default silently enables Cache Components**
- **Found during:** Task 1
- **Issue:** Omitting `--cache-components`/`--react-compiler` (as the plan's literal flag list implied was sufficient) does not default to "No" — `create-next-app` defaults Cache Components to **enabled**, confirmed by generating once and inspecting the resulting `next.config.ts` (`cacheComponents: true`).
- **Fix:** Deleted the first scaffold attempt, regenerated with `--no-react-compiler --no-cache-components` explicitly passed.
- **Files modified:** none persisted from the first attempt (temp dir deleted before merge)
- **Verification:** `next.config.ts` in the final merged scaffold contains no `cacheComponents` key.
- **Committed in:** `988244a`

**2. [Rule 1 - Bug] `package.json` "name" field defaulted to the temp scaffold directory name**
- **Found during:** Task 2
- **Issue:** `create-next-app` set `"name": "macroweek-scaffold-tmp"` (derived from the temp directory path it was invoked against).
- **Fix:** Corrected to `"name": "macroweek"`.
- **Files modified:** `package.json`
- **Verification:** `cat package.json` shows `"name": "macroweek"`.
- **Committed in:** `988244a`

**3. [Rule 2 - Missing] `AGENTS.md` excluded from the merge**
- **Found during:** Task 1
- **Issue:** `create-next-app`'s default output includes `AGENTS.md`, which is not referenced anywhere in this plan's file list and overlaps with `CLAUDE.md`'s existing role as this project's agent-guidance document.
- **Fix:** Passed `--no-agents-md` at generation time rather than moving and then deleting it.
- **Files modified:** none (file never reached the repo)
- **Verification:** `ls` of the repo root shows no `AGENTS.md`.
- **Committed in:** `988244a`

**4. Tailwind version — initially left at `4.3.3`, overturned at the Task 3 gate**
- **Found during:** Task 2 (initial deviation), then reversed during Task 3's human-verify checkpoint
- **Issue:** Task 2's literal install-command interface block does not list `tailwindcss`/`@tailwindcss/turbopack` among the packages to install, so the initial pass reasoned this was out of scope and left `create-next-app`'s transitive default of `4.3.3` in place.
- **Overturned:** At the Task 3 checkpoint, the orchestrator rejected that reasoning — CLAUDE.md's own Stack table states the pin as `4.3.5` explicitly, and this phase's stated scope is "the Version Pin Table applied," not merely the packages Task 2's action block happened to enumerate.
- **Fix:** Bumped `tailwindcss` and `@tailwindcss/turbopack` to `4.3.5`, reinstalled, reverified `npm run lint && npm run typecheck && npm run build` all exit 0.
- **Files modified:** `package.json`, `package-lock.json`
- **Verification:** `npm ls tailwindcss` resolves `4.3.5`.
- **Committed in:** `988244a`

**5. [Rule 1 - Bug, orchestrator-identified] `typescript` caret range violated its documented peer ceiling**
- **Found during:** Task 3 human-verify checkpoint (identified by the orchestrator, independently re-verified by reading `node_modules/typescript-eslint/package.json` and `node_modules/eslint-config-next/package.json` directly)
- **Issue:** `"typescript": "^6.0.3"` permits resolution up to (but not including) `7.0.0`, which includes `6.1.0+` — both `typescript-eslint@8.77.0` and `eslint-config-next@16.5.3` declare `peerDependencies.typescript: ">=4.8.4 <6.1.0"`. The caret range silently violates that ceiling; the lockfile masked it for `npm ci` today, but any `npm update` would not.
- **Fix:** Pinned exactly: `"typescript": "6.0.3"` (no caret).
- **Files modified:** `package.json`, `package-lock.json`
- **Verification:** `npm ls typescript` resolves `6.0.3` with zero `typescript@...invalid` top-level errors after reinstall (the remaining `invalid:` markers are all the unrelated `tsconfck` complaint, confirmed cosmetic).
- **Committed in:** `988244a`

**6. [Rule 1 - Bug, orchestrator-identified] `eslint@^10` resolved against plugins that don't declare `^10` support**
- **Found during:** Task 3 human-verify checkpoint (identified by the orchestrator, independently re-verified by reading `eslint-plugin-import`, `eslint-plugin-jsx-a11y`, and `eslint-plugin-react`'s `package.json` peerDependencies directly)
- **Issue:** `"eslint": "^10"` resolved to `10.17.0`. `eslint-config-next@16.5.3` bundles `eslint-plugin-import` (`peer: ^2 || ^3 || ^4 || ^5 || ^6 || ^7.2.0 || ^8 || ^9`), `eslint-plugin-jsx-a11y` (`peer: ^3 || ^4 || ^5 || ^6 || ^7 || ^8 || ^9`), and `eslint-plugin-react` (`peer: ^3 || ^4 || ^5 || ^6 || ^7 || ^8 || ^9.7`) — none declare `^10` support. `npm run lint` exiting 0 reflected that the breakage was latent, not absent.
- **Fix:** Downgraded to `"eslint": "^9"`, which resolved to `9.39.5` (ESLint 9 also defaults to flat config, so `eslint.config.mjs` required no changes).
- **Files modified:** `package.json`, `package-lock.json`
- **Verification:** `npm ls --all 2>&1 | grep -c "invalid:"` dropped from 17 to 6 (the remaining 6 are the unrelated `tsconfck` cosmetic complaint); `npm run lint` still exits 0.
- **Committed in:** `988244a`

---

**Total deviations:** 6 (3 auto-fixed during initial execution: Cache Components default, package name, AGENTS.md exclusion; 1 initial scope call overturned at the review gate: Tailwind version; 2 orchestrator-identified peer-dependency corrections applied at the review gate: typescript exact pin, eslint major-version downgrade)
**Impact on plan:** All six are precision/correctness fixes to the dependency pin set this phase exists to establish — no scope creep, no architectural change, no feature added or removed.

## Issues Encountered

- `npm run typecheck` fails on a completely fresh scaffold (`Cannot find name 'LayoutProps'`) until `npm run build` has run at least once — Next 16's ambient `LayoutProps`/`PageProps` types are generated into `.next/types/` by the build's typegen step, not by `tsc --noEmit` alone. Not a bug in this phase's code; recorded here as an operational fact for whichever future task (CI, Phase 2) scripts `typecheck` standalone — it must run `build` (or an equivalent typegen step) first on a clean checkout.
- The literal acceptance-criterion grep `grep -r "CRON_SECRET=" ... --include="*.md" -l | wc -l` returns `3`, not `0`, because three pre-existing `.planning/` plan documents (`01-02-PLAN.md`, `01-03-PLAN.md`, `01-04-PLAN.md`) contain the literal string `CRON_SECRET=` as instructional text describing the shell-redirection pattern — not the secret's actual value. Independently confirmed via `grep -rE '[0-9a-f]{64}' --include="*.md" .` returning `0` that no actual secret value appears anywhere in markdown. D-02's real constraint (no secret *value* leaked) is satisfied; the literal grep pattern is a known false-positive against the planner's own documentation and was not something this execution introduced.

## User Setup Required

None — no external service configuration required. (Plan 01-01's credential-collection checkpoint remains open and unaffected by this plan's work; this plan has zero dependency on those credentials, as designed.)

## Next Phase Readiness

- The repo now has a working, correctly-pinned Next.js 16 scaffold ready for 01-03 (first deploy) to build on.
- `npm ci` from a clean checkout resolves `typescript` to `6.0.3` and `@types/node` to the `24.x` line.
- `engines.node` (`24.x`) agrees with `.nvmrc` (`24`) on major version.
- No blockers introduced by this plan. Plan 01-01's Task 2 credential gate remains the only open blocker in the phase, unchanged.

## Self-Check: PASSED

All created files verified present on disk (`package.json`, `tsconfig.json`, `next.config.ts`, `src/app/page.tsx`, `src/app/layout.tsx`, `src/app/globals.css`, `vitest.config.ts`, `eslint.config.mjs`). Both commits (`988244a` scaffold+pins, `cf450a7` summary) verified present in `git log --oneline --all`.

---
*Phase: 01-scaffold-and-first-deploy*
*Completed: 2026-12-30*
