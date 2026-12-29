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
- [ ] Sign in on phone and laptop and see the same data
- [ ] Install to a phone home screen and use it as a standalone app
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
  strangers, no account deletion flow, no privacy policy obligation over other people's
  health data. Opening it up later is additive; closing it down would not be.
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

**Prior work:** Greenfield. Repo initialized 2026-12-29 with a `CLAUDE.md` charter and
Node pinned to 24 LTS. No code yet.

**Environment:** macOS, Node 25 installed locally but the project pins 24 LTS to match
Vercel's runtime.

## Constraints

- **Budget**: Must run free or near-free — Vercel Hobby and Supabase free tier. No paid
  services in v1. Optional custom domain is the only acceptable cost.
- **Tech stack**: Next.js 15 (App Router) + TypeScript strict, Tailwind, shadcn/ui,
  Recharts, Supabase (Postgres + Auth), Vercel. Chosen for highest
  aesthetics-and-UX return per unit of solo-developer effort, not for novelty.
- **Node**: 24 LTS. Vercel runs LTS; local Node 25 is not LTS and must not be relied on.
- **Team**: One developer, no reviewer. Phases must be small enough to spec, build, and
  verify in a single sitting.
- **Security**: Health data, even single-user. Row Level Security on every table, no
  exceptions. No passwords stored — OAuth and magic link only.
- **Design**: Light and dark are both first-class and OS-aware. Mobile-first at 390px.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Single-user, no public signup | Removes signup/onboarding/empty-state/account-deletion work and the obligation to hold other people's health data. Demos better with real data than a seeded account. Additive to open up later. | — Pending |
| Supabase Auth, Google OAuth + magic link, no passwords | Still need to gate access and sync across devices; rolling anything custom is strictly more work. No password storage, reset flow, or credential-handling criticism in a portfolio review. | — Pending |
| Supabase Postgres over local-only storage | Weekly targets, daily logs, and cardio sessions are genuinely relational, and month-over-month history is a stated requirement. Local-only storage loses everything on a browser clear and kills phone↔laptop sync. | — Pending |
| Macro targets per day-type (training / rest), not per week or per day | Matches how the developer actually trains (carb cycling). Per-week is too blunt; per-individual-day is seven forms where five would hold identical numbers. | — Pending |
| Explicit `day_type` column, defaulted from workout label, manually overridable | Deriving purely from the label is cleaner schema but misfiles exactly the ambiguous days that matter (active recovery, cardio-only). One column, zero extra taps in the common case. | — Pending |
| Workout log is a label + note, not structured sets/reps | Keeps the app a weekly dashboard instead of a training logger. ~2 taps to log at the gym vs ~15. Schema designed so structured logging is additive later. | — Pending |
| No daily macro intake logging | Targets, not a food diary. Intake logging requires a food database and portion math — a different product. | — Pending |
| Light + dark as first-class, OS-aware | Genuinely better in a dim gym, and demonstrates design-system thinking rather than a single hardcoded look. | — Pending |
| Weeks start Monday | Must be decided once and in one place. Matches how training weeks are conventionally programmed. | — Pending |
| Node pinned to 24 LTS | Local Node 25 is not LTS; Vercel runs 22/24. Prevents a works-locally-breaks-on-deploy class of bug. | — Pending |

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
*Last updated: 2026-12-29 after initialization*
