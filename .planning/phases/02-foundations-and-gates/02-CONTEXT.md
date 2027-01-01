# Phase 2: Foundations and gates - Context

**Gathered:** 2026-12-31
**Status:** Ready for planning

<domain>
## Phase Boundary

The layer every later screen inherits: a light/dark theme that follows the OS, touch-sized
components, the Monday-start week module, a database test harness, and automated checks that stop
broken code. No sign-in (Phase 3), no theme override or settings (Phase 4), no logging screens, no
charts (Phase 8).

Success criteria are the five in `.planning/ROADMAP.md` § Phase 2. Requirement: APP-02.

</domain>

<decisions>
## Implementation Decisions

### Colour and mood

- **D-01: Orange is the accent.** Used for the primary button and for marking training days. Rest
  days are neutral grey, never a second colour that could read as worse.
- **D-02: Errors and destructive actions are a clear red**, visibly distinct from the orange in both
  modes. Do not use orange or amber to mean "warning".
- **D-03: Dark mode is near-black, not pure black.** Cards sit slightly lighter than the background,
  so they separate without relying on borders.
- **D-04: Greys lean slightly warm** in both modes: backgrounds, borders and secondary text. The tint
  should be barely visible. This departs from the library's `neutral` base colour.
- **D-05: One chart colour per topic.** Sleep, cardio and bodyweight each keep one colour everywhere,
  distinguishable for colour-blind readers and in both modes. Orange stays reserved for training.
  Only the `--chart-1..5` tokens are defined in this phase. Cardio split by label (TREND-02, Phase 8)
  should use shades of the cardio colour.

Colours the user saw and approved in the mockup. Convert to oklch. Small adjustments are fine if
contrast stays at or above 4.5:1.

| Role | Dark | Light | Contrast (dark / light) |
|---|---|---|---|
| Primary button, text on it | `#fb923c`, `#431407` | `#c2410c`, `#ffffff` | 6.9 / 5.2 |
| Training tag background, text | `#3b1d0c`, `#fdba74` | `#ffedd5`, `#9a3412` | 9.1 / 6.4 |
| Background, text | `#171412`, `#f7f3ef` | near-white and near-black, warm | 16.6 / — |
| Card, secondary text on it | `#211d1a`, `#a8a099` | warm equivalents | 6.5 / — |

The light-mode greys were shown without the warm tint, so they still need choosing.

### Type and density

- **D-06: Geist**, already loaded in `src/app/layout.tsx`. No second typeface.
- **D-07: Big numbers, quiet labels.** Numbers are large and semibold. Labels and units are small and
  grey. Use tabular figures wherever numbers line up. All seven days must still fit on one phone
  screen in Phase 5 (WEEK-06), so labels stay small.
- **D-08: Medium corners**, about 10px on controls and 14px on cards. The library default
  (`--radius: 0.625rem`) already gives this, so keep it.
- **D-09: 48px for the primary button and text fields, 44px for everything else.** 44px is the floor
  for every interactive control. This supersedes the `Input h-11` (44px) figure in `CLAUDE.md` and the
  research notes; update that line in `CLAUDE.md`. Inputs keep `text-base md:text-sm`, because the 16px
  mobile size is what stops iOS zooming.

### Live site and release checks

The user left these areas to Claude, then approved both calls.

- **D-10: Replace the Next.js starter page** with a simple MacroWeek page in the new theme.
  Keep it honest: no feature claims for things that do not exist yet.
- **D-11: Add a component test page**, deployed but not linked from anywhere and marked `noindex`.
  It shows every installed control in every state, so touch sizes can be measured automatically and
  text-field zoom can be checked on a real iPhone (criterion 4). It moves behind sign-in in Phase 3.
- **D-12: A failed check blocks the release.** Broken code must not reach the production URL. The user
  still pushes straight to `main` with no pull requests, and accepts a few minutes' delay.
  The mechanism is open, but it must work on Vercel's free plan and must be shown to block.

### Claude's Discretion

- How D-12 is implemented, and how CI jobs are split.
- How the broken-policy proof (criterion 3) is run. Keep the broken policy off `main` and link the
  failing and passing runs in the plan summary.
- Route name and layout of the test page, and the wording of the public page.
- Exact oklch values, chart hues, and light-mode greys, within D-01 to D-05.
- Icons and motion: library defaults. Respect reduced-motion settings.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Scope and rules
- `.planning/ROADMAP.md` § Phase 2 — success criteria and notes, including the hands-on check of
  `calendar`, `select` and `drawer` at 390px
- `.planning/REQUIREMENTS.md` — APP-02 and the terminology table, which applies to public copy
- `CLAUDE.md` § Dates, § Database and security, § Architecture, § UI — locked conventions
- `.planning/STATE.md` § Blockers/Concerns — open review items WR-03, WR-06 and WR-09

### Stack and setup
- `.planning/research/SUMMARY.md` § Version Pin Table — install checklist and "do not install" list
- `.planning/research/STACK.md` — `globals.css`, `components.json` and component install list
  (lines 95-215), theme provider (around line 284)

### Theme and touch
- `.planning/research/ARCHITECTURE.md` § Pattern 5 and § Anti-Pattern 6 — theme as tokens
- `.planning/research/PITFALLS.md` § P14, § P15, § P18 — chart colours, tap targets, theme flash

### Dates, database tests and gates
- `.planning/research/PITFALLS.md` § P1, § P2, § P3 — the date bugs the week module must prevent
- `.planning/research/PITFALLS.md` § P10 and § Solo-Developer Gates — pgTAP and the CI gate list
- `.planning/research/ARCHITECTURE.md` § Timezone decision — `date` versus `timestamptz`

### Prior phase
- `.planning/phases/01-scaffold-and-first-deploy/01-04-SUMMARY.md` — how the database was set up, and
  why grants must be tested as the runtime role
- `.planning/phases/01-scaffold-and-first-deploy/01-REVIEW.md` § Resolution — what is still open

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/app/layout.tsx`: Geist and Geist Mono are loaded and exposed as CSS variables. `<html>` still
  needs `suppressHydrationWarning`.
- `eslint.config.mjs`: the Supabase import rule from criterion 5 already exists, with one rule per
  layer. CI only has to run `npm run lint`. It does not cover dynamic `import()`.
- `tsconfig.json`: `noUncheckedIndexedAccess` is on, ready for the week module.
- `.github/workflows/uptime.yml`: uptime monitor only. Build checks go in a separate `ci.yml`.

### Established Patterns
- Each check has been proven by making it fail once. Do the same for every new gate.
- Tailwind runs through a Turbopack rule in `next.config.ts` (`@tailwindcss/turbopack`), not the
  PostCSS setup shown in the research notes. Do not add both.

### Integration Points
- `src/app/globals.css` is still the starter theme. Replace its `prefers-color-scheme` block rather
  than adding to it, or OS dark mode will override an explicit light theme (WR-03).
- `package.json`: drop `--passWithNoTests` and `--pass-with-no-tests` once real tests exist, and update
  the table in `CLAUDE.md`.
- `engines.node` is `24.x` and `.nvmrc` is `24`, so neither holds the 24.15 floor. Tighten both with the
  CI check that compares them (WR-09).
- There is no `supabase/config.toml`, which local and CI database tests need. Creating it must not
  link to or push to the live project: its migration history is empty and a push would fail (WR-06).
- Confirm the local stack accepts the file name `0001_keep_alive.sql`.
- On this machine npm uses a mirror. After any install, check that every `resolved` URL in
  `package-lock.json` still says `registry.npmjs.org`. A CI check for this would be worthwhile.

</code_context>

<specifics>
## Specific Ideas

- The user picked each look from rendered mockups: a dark card with a large "180 g protein", a short
  list of days with Training and Rest tags, and a full-width orange button.
- The setting to design for is a dim gym, one hand, arm's length.

</specifics>

<deferred>
## Deferred Ideas

None. The discussion stayed within phase scope.

</deferred>

---

*Phase: 02-Foundations and gates*
*Context gathered: 2026-12-31*
