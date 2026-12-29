# MacroWeek

## What This Is

A single-user weekly fitness planner and tracker. You set macro targets for a week —
separate numbers for training days and rest days — then log what you actually did each
day: the workout, any cardio sessions, and how you slept. At the end of the week you
write notes on how it went and how your hydration held up.

It is built for one person (the developer) to use daily on a phone at the gym and
review on a laptop. It doubles as a portfolio piece.

## Core Value

At a glance, know how this week is going against the targets you set for it.

If charts, trends, PWA install, and everything else fail, the weekly view showing
targets next to what actually happened must work.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] Set macro targets for a week: carbs, fat, protein, fiber (grams), with separate
      values for training days and rest days
- [ ] Log the workout done on a given day as a label plus an optional free-text note
- [ ] Mark each day as a training day or a rest day, defaulted from the workout label
      but manually overridable
- [ ] Log hours of sleep for a given night
- [ ] Log cardio sessions by date with calories burned and a label, allowing multiple
      sessions on the same day
- [ ] Write end-of-week reflection notes and hydration notes for a week
- [ ] View a single week: targets alongside what was actually logged, day by day
- [ ] View trends across multiple weeks (sleep, cardio volume, consistency)
- [ ] Sign in on phone and laptop with Google and see the same data
- [ ] Install to a phone home screen and use it as a standalone app (manifest only — no
      service worker and no offline support in v1)
- [ ] Use the app in light or dark theme, following the OS setting

### Out of Scope

- **Daily food / macro intake logging** — macros here are targets you set, not a food
  diary. Intake logging turns this into MyFitnessPal and is a different product with a
  much larger surface (food database, barcode scanning, portion math).
- **Structured exercise logging (sets, reps, load, progressive overload)** — a second
  product bolted onto the first. The daily workout log is a label and a note. Schema is
  being designed so this could be added in a later milestone without migration pain.
- **Payments / subscriptions** — no value to a single-user tool or to a portfolio piece.
  Adds webhooks, test modes, and a PCI-adjacent surface for nothing.
- **Public signup** — single-user by design. No signup flow, no onboarding for
  strangers, no account deletion flow. Opening it up later is additive; closing it down
  would not be. **Correction (2026-12-29):** this is only true once signup is closed
  *server-side*. Supabase's `POST /auth/v1/signup` is open by default and the publishable
  key ships in the browser bundle, so a UI with no signup button does nothing. Until the
  dashboard setting is off and `shouldCreateUser: false` is passed, the claim of "no
  obligation over other people's health data" is false. See Phase 1 acceptance criteria.
- **Magic link / email OTP (deferred to v1.x, not permanently out)** — Supabase's built-in
  email refuses to deliver to addresses outside the project team *without a client-side
  error*, and caps at 2 messages per hour project-wide. Unusable as a primary path until
  custom SMTP is configured. Google OAuth is one tap on a phone and strictly better for
  the gym use case.
- **Progress bars or percentages against macro targets** — there is no intake data, so a
  bar at 0% implies a measurement the app does not have. This is the single most likely
  way the app could accidentally lie. Targets render as plain numbers.
- **Streak counters** — documented to backfire on break, and actively hostile to a product
  whose weekly reflection is meant to be honest. Use "days logged: 5/7" instead.
- **Social features, sharing, coaching, feeds** — not what the tool is for.
- **Native mobile apps** — the PWA covers the phone use case at a fraction of the cost.

## Context

**Developer:** Solo, no teammates and no human code reviewer. Automated and AI review
gates substitute for a second pair of eyes, so they are load-bearing rather than
optional.

**Usage reality:** Logging happens on a phone, often in a gym, often one-handed, possibly
in poor light. Review happens on a laptop. This drives mobile-first design, large tap
targets, minimum taps per log, and genuine dark-theme support.

**Dual purpose:** Real daily-use product first, portfolio piece second. Where the two
conflict, daily usability wins — but the codebase and design system should stand up to a
reviewer reading it.

**Prior work:** Greenfield. Repo initialized 2026-12-29 with a `CLAUDE.md` charter. No
code yet. Four parallel research agents (stack, features, architecture, pitfalls) plus a
synthesis ran the same day; outputs in `.planning/research/`. That research produced 14
corrections to this document, 5 of them blocking — applied 2026-12-29.

**Environment:** macOS, Node 25 installed locally. The project targets 24.x; `.nvmrc`
covers local and CI, `engines.node` covers Vercel (which ignores `.nvmrc`).

**Read before planning any phase:** `.planning/research/SUMMARY.md`. Its Version Pin Table
is the install checklist, and its Build Order (P0–P8) is the agreed phase sequence. Note
that code snippets inside `ARCHITECTURE.md` and `PITFALLS.md` were written against Next 15
and need the Next 16 deltas applied (`SUMMARY.md` § D0).

## Constraints

- **Budget**: Must run free or near-free — Vercel Hobby and Supabase free tier. No paid
  services in v1. Optional custom domain is the only acceptable cost.
- **Tech stack**: Next.js **16.5.3** (App Router) + TypeScript **6.0.3** strict, Tailwind
  **v4**, shadcn/ui on **Base UI**, Recharts, Supabase (Postgres + Auth), Vercel. Chosen
  for highest aesthetics-and-UX return per unit of solo-developer effort, not for novelty.
  TypeScript is pinned because `typescript@latest` is now TS 7 (Go-native) and is a hard
  install failure against `typescript-eslint` and `eslint-config-next`.
- **Node**: 24.x, floor **24.15**, pinned via **`engines.node` in `package.json`**.
  Vercel does **not** read `.nvmrc` and now defaults new projects to **Node 26.x**;
  `.nvmrc` is local/CI only and CI must verify the two agree. Vercel supports 26/24/22.
- **Team**: One developer, no reviewer. Phases must be small enough to spec, build, and
  verify in a single sitting.
- **Security**: Health data, even single-user. Row Level Security **enabled** on every
  table, no exceptions — a policy without `enable row level security` is inert and leaves
  the table world-writable via the publishable key, with no visible symptom. No passwords
  stored: Google OAuth only in v1, and the email/password provider disabled in the
  dashboard rather than merely absent from the UI.
- **Design**: Light and dark are both first-class and OS-aware. Mobile-first at 390px.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Single-user, no public signup | Removes signup/onboarding/empty-state/account-deletion work and the obligation to hold other people's health data. Demos better with real data than a seeded account. Additive to open up later. | ⚠️ Revisit — sound, but **must be enforced server-side**; the UI-only version is not a boundary. Closed in Phase 1 with a `curl` acceptance test |
| Supabase Auth, Google OAuth **only** in v1, no passwords | Still need to gate access and sync across devices; rolling anything custom is strictly more work. No password storage or reset flow to defend in a portfolio review. | ✓ Good — **corrected 2026-12-29**: magic link dropped from v1 (Supabase built-in email refuses non-team addresses silently, caps at 2/hour project-wide). Google OAuth is also one tap on a phone |
| Supabase Postgres over local-only storage | Weekly targets, daily logs, and cardio sessions are genuinely relational, and month-over-month history is a stated requirement. Local-only storage loses everything on a browser clear and kills phone↔laptop sync. | ✓ Good — research-validated |
| Macro targets per day-type (training / rest), not per week or per day | Matches how the developer actually trains (carb cycling). Per-week is too blunt; per-individual-day is seven forms where five would hold identical numbers. | ✓ Good — stored as **two rows per week** keyed `(user_id, week_start, day_type)`, not eight columns, so the core query is an equi-join rather than a `CASE` |
| Explicit `day_type` column, defaulted from workout label, manually overridable | Deriving purely from the label is cleaner schema but misfiles exactly the ambiguous days that matter (active recovery, cardio-only). One column, zero extra taps in the common case. | ✓ Good — plus `day_type_overridden boolean`: the label re-infers until the human has spoken, then never again |
| Workout log is a label + note, not structured sets/reps | Keeps the app a weekly dashboard instead of a training logger. ~2 taps to log at the gym vs ~15. Schema designed so structured logging is additive later. | ✓ Good — composite PKs carry `user_id` into a future `exercise_sets` child table, keeping its RLS a column comparison |
| No daily macro intake logging | Targets, not a food diary. Intake logging requires a food database and portion math — a different product. | ✓ Good — **consequence found**: targets therefore have no "actual" to sit beside, so no progress bars. The only honest planned-vs-actual metric is training days |
| Light + dark as first-class, OS-aware | Genuinely better in a dim gym, and demonstrates design-system thinking rather than a single hardcoded look. | ✓ Good — must use `next-themes` `attribute="class"`; `data-theme` silently breaks every chart's dark colours |
| Weeks start Monday | Must be decided once and in one place. Matches how training weeks are conventionally programmed. | ⚠️ Revisit — intent right, **not enforceable as originally written**. Needs `CHECK (extract(isodow from week_start) = 1)`, one pure `week.ts`, and a CI grep banning `weekStartsOn` (`date-fns` defaults to Sunday) |
| Node pinned to 24 LTS | Prevents a works-locally-breaks-on-deploy class of bug. | ⚠️ Revisit — **the stated mechanism was wrong**. Vercel does not read `.nvmrc` and defaults to Node 26.x. Fixed by `engines.node: "24.x"`; floor is 24.15 |
| TypeScript pinned to 6.0.3 | `typescript@latest` is TS 7 (Go-native), which `typescript-eslint` and `eslint-config-next` peer-cap out (`<6.1.0`). Breaking typed linting to chase a compiler is the wrong trade when the gates stand in for a reviewer. | ✓ Good — added 2026-12-29; a day-zero hard install failure if missed |
| Keep-alive cron ships with the first production deploy | Supabase pauses free projects after 7 idle days and does **not** auto-resume; restore is 185–201s of manual clicking. The portfolio link dies on day 8 — the exact moment it matters. Clock starts at deploy, so this is not later hardening. | ✓ Good — added 2026-12-29; requires the one sanctioned use of the secret key |
| No service worker in v1 | Installability needs only the native `app/manifest.ts`. `next-pwa` is abandoned and `@serwist/next` hooks into webpack, which would force `next build --webpack` and surrender Turbopack (Next 16's default). | ✓ Good — added 2026-12-29 |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd:complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-12-29 after applying research Charter Corrections (14 items, 5 blocking)*
