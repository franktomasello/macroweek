# MacroWeek

A weekly fitness planning and tracking web app. Set macro targets for a week; log
workouts, cardio, and sleep daily; reflect on the week with notes and hydration at
the end of it.

Solo-developer project. Real product first, portfolio piece second.

## Product scope

**In scope (v1)**

- Set weekly macro targets: carbs, fat, protein, fiber (grams)
- Log cardio sessions by date with calories burned (multiple sessions per day allowed)
- Log the workout done each day
- Log hours of sleep per night
- End-of-week reflection: free-text notes + hydration notes
- Weekly review view with trends across weeks

**Explicitly NOT in scope (v1)**

- Daily food/macro *intake* logging — macros are targets set weekly, not a food diary
- Payments or subscriptions
- Social features, sharing, coaching
- Native mobile apps (the web app is installable as a PWA)

## Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 15, App Router, TypeScript (strict) |
| Styling | Tailwind CSS |
| Components | shadcn/ui |
| Charts | Recharts |
| Database | Supabase Postgres |
| Auth | Supabase Auth — Google OAuth + magic link only, no passwords |
| Hosting | Vercel (Hobby, free) |
| Node | 24 LTS (see `.nvmrc`) — do not rely on Node 25 features; Vercel runs LTS |

## Conventions

- TypeScript `strict: true`. No `any` — use `unknown` and narrow.
- Server Components by default; add `"use client"` only where interactivity requires it.
- Data access goes through typed helpers in `lib/`, never raw Supabase calls in components.
- Every table has Row Level Security enabled with a `user_id = auth.uid()` policy.
  A new table without RLS is a bug, not a TODO.
- Mobile-first: design at 390px wide, then scale up. This is used on a phone at the gym.
- Weeks start **Monday**. Store `week_start` as a date; never derive it ad hoc in two places.
- All dates stored as `date`/`timestamptz`; render in the user's local timezone.

## Commands

<!-- Filled in during scaffolding. -->

## Workflow

This project uses GSD (`.planning/`) for spec-driven development. As a solo dev with
no human reviewer, the automated gates are the reviewer — do not skip them:

- `/gsd:review` on plans before executing
- `/gsd:code-review` and `/security-review` each phase
- `/gsd:verify-work` for UAT before calling a phase done

Keep phases small enough to spec, build, and verify in one sitting.
