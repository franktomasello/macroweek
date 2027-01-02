# MacroWeek

A weekly fitness planning and tracking web app. Set macro targets for a week — separate
numbers for training days and rest days — then log workouts, cardio, and sleep daily, and
reflect on the week with notes and hydration at the end of it.

Solo-developer project. Real product first, portfolio piece second.

> **Corrected 2026-12-29** against `.planning/research/SUMMARY.md` § Charter Corrections.
> Five blocking errors from the original draft are fixed below (Next 15 → 16, `.nvmrc` →
> `engines.node`, signup must be closed server-side, magic link not viable, TypeScript pin).
> Treat any pre-2026 tutorial for this stack as wrong until verified.

## Product scope

**In scope (v1)**

- Set weekly macro targets: carbs, fat, protein, fiber (grams), **separately for training
  days and rest days** — two rows per week, not eight columns
- Log cardio sessions by date with calories burned (multiple sessions per day allowed)
- Log the workout done each day as a label + optional note
- Mark each day training or rest — defaulted from the workout label, manually overridable
- Log hours of sleep per night
- End-of-week reflection: free-text notes + hydration notes
- Weekly review view, and trends across weeks

**Explicitly NOT in scope (v1)**

- Daily food/macro *intake* logging — macros are targets set weekly, not a food diary
- Structured exercise logging (sets/reps/load) — schema leaves room, v1 does not build it
- Payments or subscriptions
- Public signup, social features, sharing, coaching
- Native mobile apps (the web app is installable as a PWA)
- **Progress bars or percentages against macro targets** — there is no intake data to
  measure against, so a bar at 0% implies a measurement that does not exist. Render
  targets as plain numbers. This is the most likely way this app could accidentally lie.
- Streak counters — documented to backfire, and hostile to an honest weekly reflection

## Stack

| Layer | Choice | Notes |
|---|---|---|
| Framework | **Next.js 16.5.3**, App Router, TypeScript strict | NOT 15. Turbopack is default; `middleware.ts` is now **`proxy.ts`**; `cookies()`/`headers()`/`params` are **async-only**; `next lint` removed |
| Language | **TypeScript 6.0.3** — pinned | `typescript@latest` is **TS 7** (Go-native) and is a hard install failure against `typescript-eslint` / `eslint-config-next` (peer cap `<6.1.0`) |
| Styling | **Tailwind CSS 4.3.5** | CSS-first config. **No `tailwind.config.js`.** Tokens live in `@theme inline` in `globals.css`; dark mode is `@custom-variant dark (&:is(.dark *))`; colours are **oklch** |
| Components | **shadcn/ui CLI 4.24.1 on Base UI** (`@base-ui/react`) | NOT Radix. **`Form`/`FormField` no longer exist** — use `Field`. Uses the `cn` package, not a hand-rolled `lib/utils.ts` |
| Charts | Recharts 3.8.0 (take the shadcn registry pin) | No SSR — every chart file is `"use client"` |
| Database | Supabase Postgres | |
| Auth | **Supabase Auth — Google OAuth only in v1** | Magic link is deferred: Supabase's built-in email refuses non-team addresses silently and caps at **2/hour project-wide**. Needs custom SMTP first |
| Hosting | Vercel (Hobby, free) | Supports Node 26/24/22; **default is 26.x** |
| Node | **24.x, floor 24.15 — pinned via `engines.node`** | **Vercel does not read `.nvmrc`.** `.nvmrc` is local/CI only; CI must check the two agree |
| Testing | Vitest 5 + Playwright 1.66 | Playwright is load-bearing: Vitest cannot test async Server Components, so auth, routing, and PWA are only verifiable E2E |

Full pinned versions and the "do not install" list: `.planning/research/SUMMARY.md` § Version Pin Table.

## Conventions

### Terminology — use MacroWeek's own words

Bodyweight behaviour is modelled on an existing iPhone weight-tracking app, but **none of
that app's vocabulary may appear in this product** — not in UI copy, route names, component
names, table columns, or docs intended for users.

| Concept | Use this | Never this |
|---|---|---|
| The smoothed bodyweight figure | **Baseline** | "moving average", "trend weight" |
| A single raw weigh-in | **Scale reading** | "weight entry" |
| Rate of bodyweight change | **Weekly rate** | "rate of loss" |
| Change vs. 30 days ago | **30-day change** | — |
| The smoothing algorithm | *internal only* | never surfaced in UI |

"Exponentially-weighted moving average" is correct and fine **in code and technical
comments**. It must not reach user-facing copy. Also banned from UI copy: streak language,
"plateau" framing, and any phrasing implying a measurement the app does not have.

### Dates — the project's #1 risk

- **Calendar days are never `Date` objects.** Use the branded `IsoDate` string type so
  `strict: true` turns misuse into a compile error. `new Date("2026-01-05")` parses as UTC
  midnight and returns the *previous* day west of Greenwich.
- **Never `toISOString().slice(0,10)`.** Vercel runs UTC, so server-computed "today" is
  wrong from 19:00 to midnight local — exactly the evening-gym window this app is for.
- Every Server Action that writes a dated row takes `logDate: IsoDate` as a **required
  parameter**. No action calls `new Date()` to decide what day it is.
- Week math lives only in `src/lib/domain/week.ts` — pure, zero-dependency, UTC-anchored.
  **Do not use `date-fns` for week math** (its `startOfWeek` defaults to Sunday). It is in
  the tree only as a dependency of `react-day-picker`.
- Weeks start **Monday**, enforced structurally: `CHECK (extract(isodow from week_start) = 1)`
  on every week-keyed table, plus a CI grep failing the build if `weekStartsOn` appears in `src/`.

### Database and security

- **`alter table ... enable row level security` is the FIRST line of every table's
  migration block.** A policy without RLS enabled is completely inert and the table is
  world-writable via the publishable key — and everything still appears to work.
- Policy shape is `(select auth.uid()) = user_id`, not `auth.uid() = user_id` — the
  subquery form hoists to an InitPlan evaluated once per statement instead of per row.
- Always name the role: `to authenticated`. A policy with no `to` clause defaults to
  `public`, which includes `anon`.
- `UPDATE` needs **both** `using` and `with check`. `INSERT` needs `with check`. A missing
  `with check` writes rows with the wrong `user_id` that are invisible forever.
- `user_id uuid not null default auth.uid()` on every table — makes the orphan row
  unrepresentable rather than merely discouraged.
- Any view is `with (security_invoker = on)`. Without it a view bypasses RLS entirely.
- The Supabase SQL editor **runs as superuser and bypasses RLS** — "it works in the
  dashboard" proves nothing. pgTAP deny-cases in CI are the only real verification.
- **"No passwords" is a config state, not a UI omission** — disable the email/password
  provider in the dashboard.
- **"No public signup" must be closed server-side.** The signup endpoint is open by
  default and the publishable key ships in the browser bundle. Disable "Allow new users to
  sign up" in the dashboard, pass `shouldCreateUser: false`, and keep an allowlist as a
  second gate. **Ordering trap: sign in once yourself BEFORE disabling, or you lock
  yourself out.**
- Use `sb_publishable_…` / `sb_secret_…` keys. The legacy `anon`/`service_role` JWT keys
  are deprecated with removal targeted early 2027.

### Architecture

- Import chain is one-way: components → `src/lib/db/*` → `src/lib/supabase/*`. Nothing
  else may import a Supabase client; enforced by an ESLint `no-restricted-imports` rule.
- All reads in Server Components. All writes in Server Actions. Route Handlers exist only
  for third-party browser redirects (OAuth code exchange).
- **Sanctioned exception:** `src/lib/supabase/admin.ts` holds the secret key for the
  keep-alive cron only. First line is `import "server-only"`, never prefixed
  `NEXT_PUBLIC_`, imported by exactly one route. This is deliberate, not drift.
- No client state management. The database is the server state; URL params hold navigation
  state (`/week/2026-12-28` is bookmarkable and makes prev/next a plain `<Link>`).

### UI

- **Mobile-first at 390px.** Used one-handed, in a gym, in poor light.
- Touch targets are **44px minimum**; the primary button and text fields are **48px**. These are the
  defaults in `src/components/ui`, so no size prop is needed. The library's smaller sizes are deleted,
  so generated code that uses one fails `npm run typecheck`.
- **Do not "fix" `Input`'s `text-base md:text-sm`** — the 16px mobile size deliberately
  prevents iOS zoom-on-focus, which does not zoom back out.
- **Never `<input type="number">`** — inconsistent mobile keypads, scroll-wheel value
  mutation, silent clearing. Use `type="text"` with `inputMode="numeric"` or `"decimal"`.
- `next-themes` with **`attribute="class"`** — load-bearing, not cosmetic. shadcn's chart
  emits `.dark [data-chart=…]` rules, so `attribute="data-theme"` makes every chart
  silently keep light-mode colours in dark mode.
- No component reads the theme in JavaScript. Every colour, including chart colours, is a
  CSS custom property redefined under `.dark`.

## Commands

| Script | Command | Notes |
|---|---|---|
| `dev` | `next dev` | No `--turbopack` flag — Turbopack is the Next 16 default |
| `build` | `next build` | Same — no `--turbopack` flag needed |
| `start` | `next start` | |
| `lint` | `eslint . --max-warnings 0` | `next lint` was **removed** in Next 16; `next build` no longer lints either |
| `typecheck` | `tsc --noEmit` | |
| `test` | `TZ=America/Los_Angeles vitest run && TZ=UTC vitest run && TZ=Pacific/Kiritimati vitest run` | Runs `src/**/*.test.{ts,tsx}` and `scripts/**/*.test.ts` once per time zone. Separate processes, because reassigning `TZ` is silently ignored in Vitest's threads pool. Zero test files is a failure |
| `gates` | `node scripts/check-gates.mjs` | Static gates CI runs: banned date and import patterns, secret key use, Node floor, lockfile hosts, CI `gate.needs`, workflow safety |
| `test:e2e` | `playwright test` | Load-bearing, not optional — the only way to verify async Server Components, auth flows, and PWA install. Runs `e2e/` against a production build at 390px in Chromium and WebKit |
| `db:types` | `supabase gen types typescript --remote="$SUPABASE_PROJECT_REF" --schema public > src/lib/database.types.ts` | Regenerates DB types against the linked remote project |

## Releases

- A push to `main` builds on Vercel. The Deployment Check on the CI job `gate` decides whether
  that build gets the live address. It is on, and was shown to hold a failing commit on 2027-01-01.
- **Normal rollback:** `git revert` and push. It goes through the same gate.
- **Emergency rollback:** Instant Rollback in Vercel. On the Hobby plan it reaches only the
  previous deployment. **WARNING: it also turns off automatic assignment of the live address**, so
  later green pushes do not go live until you promote a deployment (`vercel promote <url>` or the
  dashboard).
- **A release that stays held although nothing failed:** CI never ran for that commit
  (`[skip ci]` or an Actions outage). Re-run CI, or release it with Force Promote in the dashboard.

## Workflow

Spec-driven development via GSD (`.planning/`). As a solo dev with no human reviewer, the
automated gates **are** the reviewer — do not skip them:

- `/gsd:review` on plans before executing
- `/gsd:code-review` and `/security-review` each phase
- `/gsd:verify-work` for UAT before calling a phase done

Keep phases small enough to spec, build, and verify in one sitting.

**The one gate no automation provides:** nothing verifies that the numbers are *right* —
that Tuesday's cardio actually shows up under Tuesday. Once a week, compare what the app
says against what you remember doing. This is the only test for the date-handling and
logging phases that would actually catch the bug.

<!-- GSD:workflow-start source:GSD defaults -->
## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `/gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd-debug` for investigation and bug fixing
- `/gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->

---

**Note on regenerating this file:** `gsd-sdk query generate-claude-md` will **overwrite the
Conventions and Architecture sections above with empty placeholders** and re-inflate the
stack detail from `.planning/research/STACK.md` — including stale magic-link guidance that
this project deliberately deferred. Do not run it against this file without diffing first.
Only the `GSD:workflow-*` block above is safe to regenerate.
