# Architecture Research

**Domain:** Single-user weekly fitness planning/tracking PWA (Next.js 15 App Router + Supabase Postgres/Auth)
**Researched:** 2026-12-29
**Confidence:** HIGH on schema/RLS, Supabase SSR topology, and route structure. MEDIUM on Recharts-v3-specific theming selectors and on Postgres generated-column immutability (not empirically tested — no local Postgres available; design deliberately avoids depending on it).

---

## Standard Architecture

### System Overview

```
┌──────────────────────────────────────────────────────────────────────┐
│  CLIENT (iOS Safari standalone / desktop Chrome)                     │
├──────────────────────────────────────────────────────────────────────┤
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌─────────────┐  │
│  │ Presentation │ │ Interactive  │ │ ThemeProvider│ │ SW/manifest │  │
│  │  (RSC html)  │ │ ("use client"│ │ (next-themes)│ │   (PWA)     │  │
│  │              │ │  forms, chart│ │              │ │             │  │
│  └──────────────┘ └──────┬───────┘ └──────────────┘ └─────────────┘  │
└──────────────────────────┼───────────────────────────────────────────┘
                           │ form action / fetch (RSC payload)
┌──────────────────────────┼───────────────────────────────────────────┐
│  VERCEL (Node 24)        │                                           │
├──────────────────────────┼───────────────────────────────────────────┤
│  ┌──────────────────────────────────────────────────────────────┐    │
│  │ middleware.ts  ── session refresh + unauthenticated redirect  │    │
│  └──────────────────────────────────────────────────────────────┘    │
│  ┌───────────────┐ ┌──────────────────┐ ┌─────────────────────────┐  │
│  │ Server        │ │ Server Actions   │ │ Route Handlers          │  │
│  │ Components    │ │ ("use server")   │ │ /auth/callback          │  │
│  │ (all reads)   │ │ (all writes)     │ │ /auth/confirm           │  │
│  └───────┬───────┘ └────────┬─────────┘ └───────────┬─────────────┘  │
│          │                  │                       │                │
│  ┌───────┴──────────────────┴───────────────────────┴─────────────┐  │
│  │  src/lib/db/*  — THE ONLY MODULE THAT TOUCHES TABLES           │  │
│  │  src/lib/domain/*  — week math, day-type inference, rollups    │  │
│  │  src/lib/validation/*  — zod schemas (shared form + action)    │  │
│  └───────────────────────────┬───────────────────────────────────┘   │
│  ┌───────────────────────────┴───────────────────────────────────┐   │
│  │  src/lib/supabase/{server,client,middleware}.ts  (@supabase/ssr)│  │
│  └───────────────────────────┬───────────────────────────────────┘   │
└──────────────────────────────┼───────────────────────────────────────┘
                               │ HTTPS + user JWT (never service_role)
┌──────────────────────────────┼───────────────────────────────────────┐
│  SUPABASE                    │                                       │
├──────────────────────────────┼───────────────────────────────────────┤
│  ┌───────────┐  ┌────────────┴───────────┐  ┌──────────────────┐     │
│  │ GoTrue    │  │  PostgREST             │  │ JWKS             │     │
│  │ (Auth)    │  │  (role: authenticated) │  │ (.well-known)    │     │
│  └─────┬─────┘  └────────────┬───────────┘  └──────────────────┘     │
│        │                     │                                      │
│  ┌─────┴─────────────────────┴────────────────────────────────────┐  │
│  │  POSTGRES — Row Level Security is the security boundary        │  │
│  │  auth.users ─1:1─ profiles                                     │  │
│  │                      │                                         │  │
│  │     weekly_targets  daily_logs  cardio_sessions  weekly_       │  │
│  │     (user,week,     (user,date)  (user,date,n)   reflections    │  │
│  │      day_type)                                   (user,week)   │  │
│  └────────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────┘
```

### Component Responsibilities

| Component | Responsibility | Implementation |
|-----------|----------------|----------------|
| `middleware.ts` | Refresh the Supabase session cookie on every request; bounce unauthenticated requests to `/sign-in`. **Not** the authorization boundary. | `createServerClient` over `NextRequest`/`NextResponse` cookies + `getClaims()` |
| Route group `(app)/layout.tsx` | Hard auth gate (re-verifies the user server-side), app chrome, bottom tab bar | Server Component, calls `requireUser()` |
| Server Components (pages) | All reads. Resolve route params → call `lib/db` → pass plain props down. | `async function Page({ params })` |
| Server Actions | All writes. Parse `FormData` with zod → call `lib/db` → `revalidatePath`. | `"use server"` modules colocated with routes |
| Route Handlers | **Only** third-party browser redirects: OAuth code exchange, magic-link token verification. | `app/auth/callback/route.ts`, `app/auth/confirm/route.ts` |
| `lib/supabase/*` | Three-client topology. Nothing else constructs a Supabase client. | `@supabase/ssr` ≥ 0.12.7 |
| `lib/db/*` | Typed data access. Every table query lives here. Returns domain shapes, not raw PostgREST rows. | Thin functions over the generated `Database` type |
| `lib/domain/week.ts` | **The one place Monday-start is decided.** Calendar-date arithmetic. | Pure, zero-dependency, UTC-anchored |
| `lib/domain/day-type.ts` | `inferDayType(label)` — the default that the explicit `day_type` column starts from | Pure function + keyword table |
| Postgres RLS | The actual authorization boundary | `(select auth.uid()) = user_id` on every table |

**Boundary rule (enforces CLAUDE.md):** components import from `lib/db`; `lib/db` imports from `lib/supabase`; nothing else imports `lib/supabase`. Enforce with an ESLint `no-restricted-imports` rule so a reviewer sees it is mechanical, not aspirational:

```js
// eslint.config.mjs — applied to src/app/**/*.tsx and src/components/**
'no-restricted-imports': ['error', { patterns: [{
  group: ['**/lib/supabase/*', '@supabase/supabase-js', '@supabase/ssr'],
  message: 'Data access goes through src/lib/db/*. See CLAUDE.md.'
}]}]
```

---

## The Data Model

### Keying decision: `week_start date`, no `weeks` table

Three options were considered.

| Option | Verdict |
|--------|---------|
| **`week_start date` column (Monday), natural key** | **Chosen.** |
| Surrogate `weeks(id uuid, week_start date)` table | Rejected. Adds a join to every query and an insert-if-missing dance before any write, to buy nothing. There are no week-level attributes beyond the reflection, which is already its own table keyed by `week_start`. |
| Derive the week entirely at query time from `log_date` | Rejected for targets/reflections — they have no natural date other than the week itself, so they need a real column. Accepted for `daily_logs`, which has no `week_start` column at all. |

Consequences:

- **"This week"** = `where user_id = $1 and week_start = $2` — a primary-key lookup.
- **"Last 12 weeks"** = `where user_id = $1 and week_start >= $2 order by week_start` — a range scan on the leftmost-prefix index. No `date_trunc` in the predicate, so the index is always usable.
- **`daily_logs` deliberately has no `week_start` column.** Week membership is a date range: `log_date >= $week_start and log_date < $week_start + 7`. This is sargable against the `(user_id, log_date)` primary key and sidesteps the whole question of whether a `GENERATED ALWAYS AS (date_trunc('week', log_date))` column is legal (it probably is — `date_trunc(text, timestamp)` is IMMUTABLE and `date → timestamp` is an immutable cast — but it is denormalized state that can drift and buys nothing here). **Do not add it.**
- Postgres' own `date_trunc('week', …)` already truncates to **Monday** (ISO 8601), so `public.week_start(date)` below agrees with Postgres' built-in without any offset arithmetic.

### Timezone decision: `date` for calendar days, `timestamptz` for instants

This is the single highest-risk correctness area, because Vercel functions run with `TZ=UTC` while the user logs from a phone in local time. A naive server-side `new Date().toISOString().slice(0,10)` files a 7pm-Eastern workout under **tomorrow**.

Rules:

| Column kind | Type | Why |
|---|---|---|
| `log_date`, `session_date`, `week_start` | `date` | These are *calendar days as the human experienced them*. They have no instant and no offset. Storing them as `timestamptz` would force a timezone into data that has none and reintroduce the off-by-one. |
| `created_at`, `updated_at` | `timestamptz not null default now()` | Genuine instants. Rendered in local time at display. |
| `sleep_hours` | `numeric(3,1)` on `daily_logs` | Not a time at all. Convention must be documented: **sleep for the night *ending* on `log_date`** (i.e. the morning of). Encoded as a `COMMENT ON COLUMN` so the schema is self-describing. |

Resolution of "what day is it?":

1. **Server-side default** (e.g. `/` redirecting to the current week) reads `profiles.timezone` (IANA string, single user sets it once) and resolves via `Intl`. Never `new Date()` on the server.
2. **Client-initiated writes** pass an explicit `YYYY-MM-DD` string that the user can see and change in the UI. The server never guesses a date for a mutation.
3. All calendar-date arithmetic (`weekStartOf`, `addWeeks`, `weekDays`) is done on UTC-anchored `Date` objects, which makes it DST-proof and byte-identical on server and client.

### Enum: `day_type`

A Postgres enum, not a `text` + `check`. `ALTER TYPE … ADD VALUE 'deload'` is a cheap forward path, Supabase's type generator emits it as a TS union (`Database['public']['Enums']['day_type']`), and it keeps the `weekly_targets` ↔ `daily_logs` join honest.

### Targets shape: one row per `(user, week, day_type)`, not eight columns

Rejected: a single `weekly_targets` row with `carbs_training_g, carbs_rest_g, fat_training_g, …`. Chosen: two rows per week, one per `day_type`, each with four macro columns.

Why: the core query of the entire app is "show each day's log next to the target *for that day's type*". With the row-per-day-type shape that is a plain equi-join on `(week_start, day_type)`. With the eight-column shape it is a `CASE` expression in every query, in both SQL and TypeScript, forever. Adding a third day type later is `ALTER TYPE … ADD VALUE` instead of a four-column migration.

---

## Migration 001 — Complete DDL

Ships as `supabase/migrations/<ts>_init.sql`. Authored with the Supabase CLI (`supabase migration new init`) and applied with `supabase db push`.

```sql
-- =====================================================================
-- MacroWeek initial schema
-- Weeks start MONDAY. That decision lives in public.week_start() below
-- and in src/lib/domain/week.ts, and nowhere else.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------
create type public.day_type as enum ('training', 'rest');

comment on type public.day_type is
  'Whether a calendar day is a training day or a rest day. Selects which '
  'weekly_targets row applies. Extend with ALTER TYPE ... ADD VALUE.';

-- ---------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------

-- Single SQL-side source of truth for the Monday-start rule.
-- date_trunc('week', timestamp) is ISO-8601 (Monday) and IMMUTABLE,
-- so this function is safe in CHECK constraints and expression indexes.
create or replace function public.week_start(d date)
returns date
language sql
immutable
strict
set search_path = ''
as $$
  select (date_trunc('week', d::timestamp))::date;
$$;

comment on function public.week_start(date) is
  'Monday of the ISO week containing d. The only place the week-start rule '
  'is expressed in SQL.';

-- updated_at maintenance
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- profiles  (1:1 with auth.users)
-- ---------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  timezone    text not null default 'UTC'
                check (char_length(timezone) between 1 and 64),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table  public.profiles is 'Per-user settings. One row per auth.users row.';
comment on column public.profiles.timezone is
  'IANA timezone (e.g. America/New_York). The server resolves "today" and '
  '"this week" through this. Never trust the server''s own clock timezone.';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Auto-provision a profile on signup. SECURITY DEFINER because the
-- inserting role is the auth service, not the new user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name')
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- weekly_targets  (two rows per week: one training, one rest)
-- ---------------------------------------------------------------------
create table public.weekly_targets (
  user_id    uuid not null default auth.uid()
               references auth.users (id) on delete cascade,
  week_start date not null,
  day_type   public.day_type not null,

  carbs_g    integer not null check (carbs_g   between 0 and 2000),
  fat_g      integer not null check (fat_g     between 0 and 1000),
  protein_g  integer not null check (protein_g between 0 and 1000),
  fiber_g    integer not null check (fiber_g   between 0 and 500),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint weekly_targets_pkey
    primary key (user_id, week_start, day_type),
  constraint weekly_targets_week_start_is_monday
    check (week_start = public.week_start(week_start))
);

comment on table public.weekly_targets is
  'Macro targets in grams, per week and per day type. Natural composite PK '
  'so .upsert({ onConflict: "user_id,week_start,day_type" }) is unambiguous.';

create trigger weekly_targets_set_updated_at
  before update on public.weekly_targets
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- daily_logs  (at most one per user per calendar day)
-- ---------------------------------------------------------------------
create table public.daily_logs (
  user_id   uuid not null default auth.uid()
              references auth.users (id) on delete cascade,
  log_date  date not null,

  day_type             public.day_type not null default 'rest',
  day_type_overridden  boolean not null default false,

  workout_label text check (char_length(workout_label) <= 120),
  workout_note  text check (char_length(workout_note)  <= 2000),
  sleep_hours   numeric(3,1) check (sleep_hours >= 0 and sleep_hours <= 24),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint daily_logs_pkey primary key (user_id, log_date)
);

comment on table public.daily_logs is
  'One row per user per calendar day. Workout is a label plus a note by '
  'design; structured sets/reps attach later via a child table keyed on '
  '(user_id, log_date). See migration note at bottom of this file.';
comment on column public.daily_logs.log_date is
  'Calendar day in the USER''S local timezone. Type is date, not timestamptz: '
  'there is no instant here. Never derived from the server clock.';
comment on column public.daily_logs.day_type is
  'Explicit, not derived. Application seeds it from inferDayType(workout_label); '
  'the user can override.';
comment on column public.daily_logs.day_type_overridden is
  'True once the user has set day_type by hand. While false, editing '
  'workout_label re-infers day_type; once true, the label never moves it again.';
comment on column public.daily_logs.sleep_hours is
  'Hours slept the night ENDING on log_date (i.e. the morning of log_date).';

create trigger daily_logs_set_updated_at
  before update on public.daily_logs
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- cardio_sessions  (many per day)
-- ---------------------------------------------------------------------
create table public.cardio_sessions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid()
                 references auth.users (id) on delete cascade,
  session_date date not null,

  label            text not null check (char_length(label) between 1 and 120),
  calories_burned  integer check (calories_burned between 0 and 10000),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.cardio_sessions is
  'Multiple sessions per day are expected, so this gets a surrogate key. '
  'Insert/delete only — never upserted.';

create index cardio_sessions_user_date_idx
  on public.cardio_sessions using btree (user_id, session_date);

create trigger cardio_sessions_set_updated_at
  before update on public.cardio_sessions
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- weekly_reflections  (one per user per week)
-- ---------------------------------------------------------------------
create table public.weekly_reflections (
  user_id    uuid not null default auth.uid()
               references auth.users (id) on delete cascade,
  week_start date not null,

  notes           text check (char_length(notes)           <= 5000),
  hydration_notes text check (char_length(hydration_notes) <= 2000),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint weekly_reflections_pkey primary key (user_id, week_start),
  constraint weekly_reflections_week_start_is_monday
    check (week_start = public.week_start(week_start))
);

create trigger weekly_reflections_set_updated_at
  before update on public.weekly_reflections
  for each row execute function public.set_updated_at();
```

### Index inventory and why it is complete

| Table | Index | Serves |
|---|---|---|
| `profiles` | PK `(id)` | RLS filter + lookup |
| `weekly_targets` | PK `(user_id, week_start, day_type)` | RLS filter (leftmost `user_id`), "this week", "last 12 weeks" range scan |
| `daily_logs` | PK `(user_id, log_date)` | RLS filter, week range scan, "last 90 days" trends |
| `cardio_sessions` | PK `(id)` + `(user_id, session_date)` | RLS filter + week range scan |
| `weekly_reflections` | PK `(user_id, week_start)` | RLS filter, week lookup |

Supabase's performance advisor requires an index on every column an RLS policy filters on. Because every composite primary key leads with `user_id`, that requirement is satisfied by the primary keys themselves — no extra single-column `user_id` indexes needed. `cardio_sessions` is the one table whose PK is a surrogate, which is exactly why it carries an explicit `(user_id, session_date)` index.

---

## Migration 002 — Row Level Security

**Every statement below is mandatory.** Policies are written per-command rather than `for all` so that intent is legible to a reviewer and so that `profiles` can simply have no DELETE policy at all.

```sql
-- =====================================================================
-- Row Level Security
--
-- Two failure modes to understand before reading this:
--
--  1. RLS ENABLED, NO POLICY  -> every query silently returns ZERO ROWS.
--     No error. No warning. Your UI renders an empty state and you spend
--     an hour debugging the fetch. If a table "has no data", check
--     pg_policies before you check anything else.
--
--  2. POLICIES WRITTEN, RLS NOT ENABLED -> policies are inert and the
--     table is fully readable and writable by anyone holding the
--     publishable key. This is the dangerous one, and it looks like
--     everything works. `alter table ... enable row level security` is
--     not optional boilerplate; it is the switch.
-- =====================================================================

alter table public.profiles            enable row level security;
alter table public.weekly_targets      enable row level security;
alter table public.daily_logs          enable row level security;
alter table public.cardio_sessions     enable row level security;
alter table public.weekly_reflections  enable row level security;

-- Defense in depth: Supabase's default privileges grant table DML in the
-- public schema to anon, authenticated and service_role. anon has no
-- policies here so it already gets nothing, but revoking the grant means
-- a future accidentally-permissive policy cannot be reached by anon at all.
revoke all on public.profiles           from anon;
revoke all on public.weekly_targets     from anon;
revoke all on public.daily_logs         from anon;
revoke all on public.cardio_sessions    from anon;
revoke all on public.weekly_reflections from anon;

-- ---------------------------------------------------------------------
-- profiles
-- Keyed on id (= auth.users.id), so the predicate compares against id,
-- not user_id. This asymmetry is the single easiest policy to get wrong.
-- No DELETE policy: profiles die with the auth user via ON DELETE CASCADE.
-- ---------------------------------------------------------------------
create policy "profiles_select_own"
  on public.profiles for select to authenticated
  using ( (select auth.uid()) = id );

create policy "profiles_insert_own"
  on public.profiles for insert to authenticated
  with check ( (select auth.uid()) = id );

create policy "profiles_update_own"
  on public.profiles for update to authenticated
  using      ( (select auth.uid()) = id )
  with check ( (select auth.uid()) = id );

-- ---------------------------------------------------------------------
-- weekly_targets
-- ---------------------------------------------------------------------
create policy "weekly_targets_select_own"
  on public.weekly_targets for select to authenticated
  using ( (select auth.uid()) = user_id );

create policy "weekly_targets_insert_own"
  on public.weekly_targets for insert to authenticated
  with check ( (select auth.uid()) = user_id );

create policy "weekly_targets_update_own"
  on public.weekly_targets for update to authenticated
  using      ( (select auth.uid()) = user_id )
  with check ( (select auth.uid()) = user_id );

create policy "weekly_targets_delete_own"
  on public.weekly_targets for delete to authenticated
  using ( (select auth.uid()) = user_id );

-- ---------------------------------------------------------------------
-- daily_logs
-- ---------------------------------------------------------------------
create policy "daily_logs_select_own"
  on public.daily_logs for select to authenticated
  using ( (select auth.uid()) = user_id );

create policy "daily_logs_insert_own"
  on public.daily_logs for insert to authenticated
  with check ( (select auth.uid()) = user_id );

create policy "daily_logs_update_own"
  on public.daily_logs for update to authenticated
  using      ( (select auth.uid()) = user_id )
  with check ( (select auth.uid()) = user_id );

create policy "daily_logs_delete_own"
  on public.daily_logs for delete to authenticated
  using ( (select auth.uid()) = user_id );

-- ---------------------------------------------------------------------
-- cardio_sessions
-- ---------------------------------------------------------------------
create policy "cardio_sessions_select_own"
  on public.cardio_sessions for select to authenticated
  using ( (select auth.uid()) = user_id );

create policy "cardio_sessions_insert_own"
  on public.cardio_sessions for insert to authenticated
  with check ( (select auth.uid()) = user_id );

create policy "cardio_sessions_update_own"
  on public.cardio_sessions for update to authenticated
  using      ( (select auth.uid()) = user_id )
  with check ( (select auth.uid()) = user_id );

create policy "cardio_sessions_delete_own"
  on public.cardio_sessions for delete to authenticated
  using ( (select auth.uid()) = user_id );

-- ---------------------------------------------------------------------
-- weekly_reflections
-- ---------------------------------------------------------------------
create policy "weekly_reflections_select_own"
  on public.weekly_reflections for select to authenticated
  using ( (select auth.uid()) = user_id );

create policy "weekly_reflections_insert_own"
  on public.weekly_reflections for insert to authenticated
  with check ( (select auth.uid()) = user_id );

create policy "weekly_reflections_update_own"
  on public.weekly_reflections for update to authenticated
  using      ( (select auth.uid()) = user_id )
  with check ( (select auth.uid()) = user_id );

create policy "weekly_reflections_delete_own"
  on public.weekly_reflections for delete to authenticated
  using ( (select auth.uid()) = user_id );
```

### Policy design notes (all verified against Supabase docs)

1. **`(select auth.uid())`, never bare `auth.uid()`.** Wrapping in a subquery triggers an `initPlan`, so Postgres evaluates the function once per statement instead of once per row. Supabase's own performance advisor flags the unwrapped form. There is no downside — the value is constant for the statement.
2. **Always name the role with `to authenticated`.** A policy with no `to` clause defaults to `public`, a role every role belongs to — including `anon`. Naming the role makes Postgres short-circuit before evaluating the predicate for anonymous requests.
3. **UPDATE needs both `using` and `with check`.** `using` decides which existing rows you may target; `with check` validates the post-update row. Omit `with check` and a user could in principle rewrite `user_id` to someone else's.
4. **UPDATE also needs a SELECT policy.** Supabase docs state this explicitly: an UPDATE operation requires a corresponding SELECT policy. An upsert that chains `.select()` needs INSERT + UPDATE + SELECT.
5. **`default auth.uid()` on `user_id` is belt-and-braces, not the control.** It means plain inserts need not carry `user_id`, but the `with check` clause is what actually enforces ownership. For **upserts, pass `user_id` explicitly** — PostgREST's documented contract is that primary-key columns must be present in the payload to upsert, and `user_id` is part of the composite PK on three of these tables. Resolve it server-side from the verified session, never from client input.
6. **`service_role` bypasses RLS entirely** (it holds `bypassrls`). The secret/service key must never appear in this application. If the app ever needs it, that is a design error to escalate, not a shortcut.
7. **Verification is a build step, not a hope.** After each migration, run the Supabase Security Advisor and assert zero `rls_disabled_in_public` and zero `policy_exists_rls_disabled` findings. Add a smoke test that an anonymous `@supabase/supabase-js` client gets zero rows from every table.

### The future extension point (do NOT create now)

Structured exercise logging attaches as a child of `daily_logs` using the composite key, requiring **zero changes** to any existing table:

```sql
-- MIGRATION 00N, A LATER MILESTONE. Not part of v1.
create table public.exercise_sets (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid()
                  references auth.users (id) on delete cascade,
  log_date      date not null,
  exercise_name text not null check (char_length(exercise_name) between 1 and 120),
  set_index     smallint not null check (set_index >= 1),
  reps          smallint check (reps between 0 and 1000),
  load_kg       numeric(6,2) check (load_kg >= 0),
  rpe           numeric(3,1) check (rpe between 0 and 10),
  created_at    timestamptz not null default now(),
  foreign key (user_id, log_date)
    references public.daily_logs (user_id, log_date) on delete cascade,
  unique (user_id, log_date, exercise_name, set_index)
);
-- + enable RLS + the same four policies.
```

Two properties make this painless, and both are consequences of v1 decisions:
- `daily_logs` has a **natural composite PK `(user_id, log_date)`**, so the child FK carries `user_id` for free — which means the child's RLS policy is a plain column comparison, not a subquery against the parent.
- `workout_label` stays `text`. A later `workout_templates` table plus a **nullable** `daily_logs.workout_template_id` is purely additive; no backfill, no not-null migration.

---

## Recommended Project Structure

```
macroweek/
├── .nvmrc                          # 24
├── supabase/
│   ├── config.toml
│   ├── migrations/                 # 001_init.sql, 002_rls.sql, ...
│   └── seed.sql                    # realistic demo data (portfolio)
├── src/
│   ├── app/
│   │   ├── layout.tsx              # <html suppressHydrationWarning>, ThemeProvider
│   │   ├── globals.css             # @theme tokens: light + .dark
│   │   ├── manifest.ts             # MetadataRoute.Manifest (PWA)
│   │   ├── (auth)/                 # unauthenticated shell: centered card, no nav
│   │   │   ├── layout.tsx
│   │   │   └── sign-in/
│   │   │       ├── page.tsx
│   │   │       └── actions.ts
│   │   ├── auth/                   # NOT a route group — real URLs Supabase redirects to
│   │   │   ├── callback/route.ts   # OAuth: exchangeCodeForSession
│   │   │   ├── confirm/route.ts    # magic link: verifyOtp(token_hash, type)
│   │   │   └── auth-code-error/page.tsx
│   │   └── (app)/                  # authenticated shell: tab bar, user menu
│   │       ├── layout.tsx          # requireUser() gate
│   │       ├── page.tsx            # redirect -> /week/<current monday>
│   │       ├── week/[weekStart]/
│   │       │   ├── page.tsx        # ★ THE weekly view
│   │       │   ├── targets/page.tsx
│   │       │   ├── reflection/page.tsx
│   │       │   └── actions.ts      # saveTargets, saveReflection
│   │       ├── day/[date]/
│   │       │   ├── page.tsx        # workout label/note, sleep, day_type, cardio
│   │       │   └── actions.ts      # saveDailyLog, addCardio, deleteCardio
│   │       ├── trends/page.tsx
│   │       └── settings/page.tsx   # timezone, theme, sign out
│   ├── components/
│   │   ├── ui/                     # shadcn/ui primitives (generated)
│   │   ├── charts/                 # ChartContainer wrappers; token-driven only
│   │   └── week/                   # WeekGrid, DayCard, TargetDelta, ...
│   ├── lib/
│   │   ├── supabase/
│   │   │   ├── client.ts           # createBrowserClient  — auth only
│   │   │   ├── server.ts           # createServerClient + cookies()
│   │   │   └── middleware.ts       # updateSession()
│   │   ├── db/                     # ★ the only module that names a table
│   │   │   ├── profiles.ts
│   │   │   ├── weekly-targets.ts
│   │   │   ├── daily-logs.ts
│   │   │   ├── cardio-sessions.ts
│   │   │   ├── weekly-reflections.ts
│   │   │   └── week-view.ts        # the composite read for /week/[weekStart]
│   │   ├── domain/
│   │   │   ├── week.ts             # ★ Monday lives here and nowhere else
│   │   │   ├── day-type.ts         # inferDayType(label)
│   │   │   └── rollups.ts          # weekly cardio/sleep/consistency math
│   │   ├── validation/             # zod schemas (form + action share them)
│   │   ├── auth.ts                 # requireUser(), getProfile()
│   │   └── types/database.ts       # supabase gen types typescript
│   └── middleware.ts               # Next.js entry; delegates to lib/supabase/middleware
└── public/icon-{192,512,maskable}.png
```

### Structure Rationale

- **`(auth)` / `(app)` route groups** give two genuinely different shells — a centered sign-in card versus an app frame with a bottom tab bar — without either appearing in the URL. The `(app)/layout.tsx` is where the real auth gate lives.
- **`auth/` is deliberately *not* a route group.** Supabase redirects browsers to literal `/auth/callback` and `/auth/confirm` URLs; those must exist as real paths and be registered in the Supabase dashboard's redirect allow-list.
- **`week/[weekStart]` is a URL parameter, not client state.** `/week/2026-12-28` is bookmarkable, server-renderable, and makes previous/next week a plain `<Link>` with zero client-side date math. Deep links from a future push notification work for free.
- **`lib/db` vs `lib/domain`:** `db` knows about Postgres and returns rows; `domain` is pure, has no imports, and is trivially unit-testable. Week math and day-type inference are the two things most likely to have a subtle bug, so they live where tests are cheapest.
- **`actions.ts` colocated with routes** rather than a global `actions/` folder: a Server Action is part of that route's contract, and colocation keeps the revalidation target obvious.

---

## Architectural Patterns

### Pattern 1: The three-client Supabase topology

**What:** `@supabase/ssr` requires three distinct client constructions because three different runtimes own cookies differently.
**When:** Always. Never construct a Supabase client anywhere else.
**Trade-offs:** Three files of near-identical boilerplate, but attempting to share one causes the random-logout class of bug.

```ts
// src/lib/supabase/server.ts — Server Components, Server Actions, Route Handlers
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import type { Database } from '@/lib/types/database'

export async function createClient() {
  const cookieStore = await cookies()          // async in Next 15
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options))
          } catch {
            // Called from a Server Component, which cannot set cookies.
            // Safe to ignore: middleware already refreshed the session.
          }
        },
      },
    },
  )
}
```

```ts
// src/lib/supabase/middleware.ts — session refresh on every request
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options))
          Object.entries(headers).forEach(([k, v]) => supabaseResponse.headers.set(k, v))
        },
      },
    },
  )

  // DO NOT RUN ANY CODE BETWEEN createServerClient AND THIS LINE.
  // Supabase documents this explicitly; violating it produces users being
  // randomly logged out, which is close to undebuggable.
  const { data } = await supabase.auth.getClaims()

  if (!data?.claims && !request.nextUrl.pathname.startsWith('/auth')
                    && request.nextUrl.pathname !== '/sign-in') {
    const url = request.nextUrl.clone()
    url.pathname = '/sign-in'
    return NextResponse.redirect(url)
  }

  // Must return supabaseResponse itself (or copy its cookies onto any
  // response you build instead). Returning a fresh NextResponse drops the
  // refreshed tokens and logs the user out on the next request.
  return supabaseResponse
}
```

`src/lib/supabase/client.ts` (`createBrowserClient`) exists for exactly one job in v1: `signInWithOAuth`, which must initiate the PKCE redirect from the browser. It performs **no data access**.

**Auth verification, in order of trust:** `getClaims()` verifies the JWT signature (locally against the cached JWKS when the project uses asymmetric keys, otherwise via a call to the Auth server) and is the current recommendation for server-side checks. `getUser()` always round-trips to the Auth server and is fine but slower. **`getSession()` must never be used for authorization in server code** — it reads the cookie without revalidating it.

### Pattern 2: Monday in exactly one place, timezone in exactly one other

**What:** Calendar-date arithmetic is UTC-anchored and pure; real timezones are touched only to answer "what is today".
**When:** Every date operation in the app.
**Trade-offs:** Requires discipline to never call `new Date()` outside this module. Buys DST-proof, server/client-identical results with zero dependencies.

```ts
// src/lib/domain/week.ts
// ─────────────────────────────────────────────────────────────────────
// WEEKS START MONDAY. This file is the only place that encodes that.
// Matches Postgres' public.week_start() / date_trunc('week', ...), which
// is ISO-8601 and therefore also Monday.
// ─────────────────────────────────────────────────────────────────────

/** A calendar date with no timezone, always 'YYYY-MM-DD'. */
export type IsoDate = string & { readonly __isoDate: unique symbol }

export const isIsoDate = (s: string): s is IsoDate => /^\d{4}-\d{2}-\d{2}$/.test(s)

// Anchor at UTC midnight so arithmetic can never be perturbed by the host's
// TZ or by a DST transition. These Dates are carriers, not instants.
const parse = (s: IsoDate) => new Date(`${s}T00:00:00Z`)
const fmt   = (d: Date) => d.toISOString().slice(0, 10) as IsoDate

export function weekStartOf(date: IsoDate): IsoDate {
  const d = parse(date)
  const mondayOffset = (d.getUTCDay() + 6) % 7   // Sun=0 -> 6, Mon=1 -> 0
  d.setUTCDate(d.getUTCDate() - mondayOffset)
  return fmt(d)
}

export function addDays(date: IsoDate, n: number): IsoDate {
  const d = parse(date); d.setUTCDate(d.getUTCDate() + n); return fmt(d)
}

export const addWeeks = (weekStart: IsoDate, n: number) => addDays(weekStart, n * 7)

/** The seven days Mon..Sun of a week. Drives the week grid. */
export const weekDays = (weekStart: IsoDate): IsoDate[] =>
  Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))

/** Half-open range for "rows belonging to this week": [start, end). */
export const weekRange = (weekStart: IsoDate) =>
  ({ gte: weekStart, lt: addWeeks(weekStart, 1) })

/**
 * The ONLY function in the codebase that consults a real timezone.
 * 'en-CA' renders as YYYY-MM-DD. Never use toISOString() for this —
 * it converts to UTC and files a 7pm-Eastern log under tomorrow.
 */
export function todayIn(timeZone: string): IsoDate {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date()) as IsoDate
}
```

The server resolves "this week" as `weekStartOf(todayIn(profile.timezone))`. Mutations always carry an explicit `IsoDate` from the UI.

### Pattern 3: Upsert-in-place for naturally-keyed rows

**What:** The UI edits weekly targets, daily logs and reflections *in place* — there is no create-versus-edit distinction. Model that as a single upsert against a natural key rather than a read-then-insert-or-update.
**When:** `weekly_targets`, `daily_logs`, `weekly_reflections`. **Never** `cardio_sessions` (surrogate key, insert/delete).
**Trade-offs:** One round trip and no race, versus losing the ability to distinguish "created" from "updated" in the response. For this app that distinction has no value.

```ts
// src/lib/db/weekly-targets.ts
import { createClient } from '@/lib/supabase/server'
import type { IsoDate } from '@/lib/domain/week'
import type { Database } from '@/lib/types/database'

type DayType = Database['public']['Enums']['day_type']
export type MacroSet = { carbs_g: number; fat_g: number; protein_g: number; fiber_g: number }

/** Writes BOTH day-type rows for a week in one statement. */
export async function upsertWeeklyTargets(
  userId: string,
  weekStart: IsoDate,
  sets: Record<DayType, MacroSet>,
) {
  const supabase = await createClient()
  const rows = (Object.keys(sets) as DayType[]).map((day_type) => ({
    user_id: userId,          // explicit: it is part of the composite PK
    week_start: weekStart,
    day_type,
    ...sets[day_type],
  }))

  const { error } = await supabase
    .from('weekly_targets')
    .upsert(rows, { onConflict: 'user_id,week_start,day_type' })

  if (error) throw error
}
```

Upsert requirements, each of which is a real failure if missed:

| Requirement | Consequence if missed |
|---|---|
| A UNIQUE/PK constraint over exactly the `onConflict` columns | `42P10 there is no unique or exclusion constraint matching the ON CONFLICT specification` |
| `onConflict` column list matches the constraint column-for-column | same error, often mid-demo |
| INSERT **and** UPDATE policies both present | the update branch silently affects zero rows |
| SELECT policy too, if you chain `.select()` | returns `[]` and the action thinks the write failed |
| `user_id` present in the payload for composite-PK tables | PostgREST requires PK columns in the values to upsert |

`daily_logs` takes the same shape with `onConflict: 'user_id,log_date'`; `weekly_reflections` with `onConflict: 'user_id,week_start'`.

### Pattern 4: Server Action for our writes, Route Handler only for their redirects

**What:** A hard rule for which server primitive to reach for.
**When:** Every mutation.

| Need | Primitive | Why |
|---|---|---|
| Save targets / log / reflection / cardio | **Server Action** | Progressive enhancement (the form posts without JS, which matters on flaky gym wifi), no client fetch wiring, typed end to end, and `revalidatePath` returns the mutation result *and* the fresh UI in a single round trip |
| OAuth code exchange, magic-link token verification | **Route Handler** | A third party redirects a browser via `GET` to a fixed URL. Only a route handler can answer that. |
| `manifest.ts` | File convention | Next.js generates it |
| Anything else | Neither | If you want a route handler for your own UI's data, you have skipped a Server Component |

```ts
// src/app/(app)/day/[date]/actions.ts
'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { requireUser } from '@/lib/auth'
import { upsertDailyLog } from '@/lib/db/daily-logs'
import { weekStartOf, isIsoDate } from '@/lib/domain/week'
import { inferDayType } from '@/lib/domain/day-type'

const Schema = z.object({
  logDate: z.string().refine(isIsoDate),
  workoutLabel: z.string().max(120).nullish(),
  workoutNote: z.string().max(2000).nullish(),
  sleepHours: z.coerce.number().min(0).max(24).nullish(),
  dayType: z.enum(['training', 'rest']).nullish(),   // present only when overridden
})

export type SaveState = { ok: boolean; message?: string }

// useActionState-compatible: expected errors are RETURN VALUES, not throws.
export async function saveDailyLog(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const parsed = Schema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) return { ok: false, message: 'Check the highlighted fields.' }

  const { user } = await requireUser()
  const { logDate, dayType, workoutLabel, ...rest } = parsed.data

  const overridden = dayType != null
  await upsertDailyLog(user.id, {
    log_date: logDate,
    workout_label: workoutLabel ?? null,
    day_type: overridden ? dayType : inferDayType(workoutLabel),
    day_type_overridden: overridden,
    ...rest,
  })

  revalidatePath(`/day/${logDate}`)
  revalidatePath(`/week/${weekStartOf(logDate)}`)   // the week view reads this row
  return { ok: true }
}
```

Note `day_type_overridden`: while false, editing the workout label re-infers the type; once the user has touched the toggle, the label never moves it again. One boolean removes a genuinely confusing behaviour.

### Pattern 5: Theme as a token layer, charts included

**What:** Every colour — including every colour inside a chart — is a CSS custom property that is redefined under `.dark`. No component ever reads the current theme in JavaScript in order to pick a colour.
**When:** Always.
**Trade-offs:** Requires that chart colours be expressed as `var(--…)` rather than hex, which is slightly less obvious. Buys instant, flash-free recolouring with zero re-render and zero SSR mismatch.

```
OS prefers-color-scheme
        ↓
next-themes ThemeProvider  attribute="class"  defaultTheme="system"
        ↓  (adds/removes `.dark` on <html>)
globals.css  :root { --background, --foreground, --chart-1..5, ... }
             .dark { ...same names, different values... }
        ↓
Tailwind v4 @theme  →  bg-background, text-muted-foreground, ...
        ↓
shadcn/ui primitives  +  ChartContainer
        ↓
Recharts SVG attributes: fill="var(--color-sleep)" stroke="var(--border)"
```

```tsx
// src/app/layout.tsx
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning is REQUIRED: next-themes mutates <html>
    // before React hydrates. Without it you get a hydration error on
    // every single page load.
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider
          attribute="class"      // MUST be "class" — see note below
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  )
}
```

**`attribute="class"` is load-bearing for charts.** shadcn's chart component emits its per-chart colour variables with `const THEMES = { light: "", dark: ".dark" }`, generating a `.dark [data-chart=…] { --color-x: … }` rule. If you configure next-themes with `attribute="data-theme"` instead, that selector never matches and **every chart silently keeps its light-mode colours in dark mode** — the exact failure this project must avoid. Tailwind v4 must agree: `@custom-variant dark (&:is(.dark *));`.

Three more chart-theming facts, all verified:

1. **`ChartConfig` supports a `theme` key** — `{ label: 'Sleep', theme: { light: '#…', dark: '#…' } }` — but prefer `color: 'var(--chart-1)'` with `--chart-1` redefined under `.dark`. The CSS-variable route resolves at paint time, so it also covers colours you pass directly to Recharts props and anything rendered inside a tooltip.
2. **`ChartContainer` styles Recharts internals with brittle attribute selectors**, e.g. `[&_.recharts-cartesian-grid_line[stroke='#ccc']]:stroke-border/50`. These depend on Recharts emitting a literal `stroke="#ccc"` default. Recharts 3 changed axis-tick markup and in places sets `fill` as an inline style, which beats a class. **Verify axis-tick and grid-line colour in both themes by eye** in the first chart phase; if they do not follow, pass explicit props: `<XAxis tick={{ fill: 'var(--muted-foreground)' }} stroke="var(--border)" />`. Treat this as an expected 30-minute task, not a surprise. (MEDIUM confidence — shadcn closed its "Support Recharts v3" issue in March 2026, but the selector set on `main` still targets the v2 shape in places.)
3. **PWA theme-color must be declared twice.** `manifest.ts` takes a single `theme_color`, which cannot respond to a media query. Export per-scheme values from `metadata` so the iOS status bar matches:
   ```ts
   export const metadata: Metadata = {
     themeColor: [
       { media: '(prefers-color-scheme: light)', color: '#ffffff' },
       { media: '(prefers-color-scheme: dark)',  color: '#0a0a0a' },
     ],
   }
   ```

**Anti-pattern:** `const { theme } = useTheme(); <Line stroke={theme === 'dark' ? '#fff' : '#000'} />`. `useTheme()` returns `undefined` on the server and on the first client render, so this flashes the wrong colour, forces the chart into a client component tree, and re-renders the whole chart on every theme change.

---

## Data Flow

### Read flow — `/week/2026-12-28`

```
GET /week/2026-12-28
    ↓
middleware.ts ── updateSession() ── refreshes auth cookies, or 302 → /sign-in
    ↓
(app)/layout.tsx ── requireUser() ── verifies the session server-side
    ↓
week/[weekStart]/page.tsx  (Server Component)
    ↓  weekStart validated with isIsoDate + weekStartOf (canonicalise or 404)
lib/db/week-view.ts :: getWeekView(userId, weekStart)
    ↓  Promise.all — four parallel PostgREST calls, not four sequential ones
    ├─ weekly_targets      eq(week_start)                 → 2 rows
    ├─ daily_logs          gte/lt(log_date, weekRange)     → ≤ 7 rows
    ├─ cardio_sessions     gte/lt(session_date, weekRange) → n rows
    └─ weekly_reflections  eq(week_start)                  → 0..1 rows
    ↓  every call carries the user JWT; Postgres RLS filters by user_id
lib/domain/rollups.ts ── stitch into WeekView:
    weekDays(weekStart).map(d => ({
      date: d,
      log: logsByDate[d] ?? null,
      target: targetsByDayType[log?.day_type ?? 'rest'],   ← the core join
      cardio: cardioByDate[d] ?? [],
    }))
    ↓  plain serialisable props
<WeekGrid days={…} reflection={…} />   (Server Component)
    └─ <DayCard> × 7   (Server, with small "use client" islands for toggles)
```

The `log.day_type → target` lookup is the product. Everything else on the page is garnish.

### Write flow — editing a day

```
<form action={formAction}>              ← "use client", useActionState
    ↓  POST (works without JS)
Server Action saveDailyLog
    ↓  zod safeParse → expected errors returned, not thrown
requireUser() → verified user.id    (client-sent user_id is never trusted)
    ↓
lib/db/daily-logs.ts :: upsertDailyLog
    ↓  .upsert(row, { onConflict: 'user_id,log_date' })
PostgREST → Postgres: INSERT ... ON CONFLICT DO UPDATE
    ↓  RLS with check ((select auth.uid()) = user_id)
revalidatePath('/day/<date>'); revalidatePath('/week/<monday>')
    ↓
Single response carries BOTH the action result and the re-rendered RSC payload
```

### State management

There is effectively none. Server state is the database; `revalidatePath` is the cache invalidation; URL params hold navigation state. No Zustand, no Redux, no React Query. Client state is confined to:

- `useActionState` for pending/error on each form
- `useOptimistic` for the day-type toggle and the sleep-hours stepper, where a round trip would feel laggy at the gym
- `next-themes` for the theme, in `localStorage`

**Theme preference is deliberately not a database column in v1.** Reading it server-side would require a query before first paint; `localStorage` plus `defaultTheme="system"` satisfies "follows the OS setting" with no flash. Cross-device theme sync is a non-requirement. Adding `profiles.theme_preference` later is additive.

### Key data flows

1. **Target↔log join:** `daily_logs.day_type` selects which of the two `weekly_targets` rows applies to that day. This is the only non-trivial relationship in the schema and it is a plain equi-join by construction.
2. **Day-type defaulting:** `workout_label` → `inferDayType()` → `day_type`, *once*, at write time, and only while `day_type_overridden` is false. Inference never happens at read time — the column is the truth.
3. **Trends:** one range query per table over the last N weeks, aggregated in `lib/domain/rollups.ts`. Charts receive pre-aggregated arrays and never aggregate client-side.
4. **Week navigation:** `addWeeks(weekStart, ±1)` → `<Link href={'/week/' + …}>`. Prefetched, server-rendered, no client date math.

---

## Scaling Considerations

This is a one-user application. Honest answer: it does not need to scale, and designing for scale here would be the mistake. What follows is what *actually* breaks, in order.

| Scale | Adjustments |
|---|---|
| 1 user (actual) | Nothing. Four parallel queries per page view against tables with at most a few thousand rows. |
| 1–1k users (if opened up) | Still nothing structural. Add `profiles` row-count monitoring and the signup flow that was deliberately cut. Supabase free tier's 500 MB covers this comfortably. |
| 1k+ users | Collapse the week view's four round trips into one `security definer` RPC returning JSON; add a composite covering index if `EXPLAIN` shows heap fetches dominating. |

### Scaling priorities (really: reliability priorities)

1. **Supabase free-tier inactivity pause — the first thing that will actually bite.** Free projects are paused after **one week** of inactivity; the REST, Auth and Realtime endpoints stop answering until a manual restore. Daily personal use prevents it, but a two-week holiday means a recruiter clicking the portfolio link gets a dead app. Mitigation: a Vercel Cron hitting a trivial authenticated endpoint every ~3 days, or an uptime monitor pinging the REST endpoint. Cost: zero. Put this in the hardening slice, not "later".
2. **Region mismatch — free latency win.** Four parallel queries per page view each pay the Vercel-function-to-Supabase round trip. Co-locate the Vercel project region and the Supabase project region (e.g. both `us-east-1` / `iad1`). Getting this wrong adds 100–300 ms to every page and cannot be fixed later without recreating the Supabase project.
3. **Cold starts on the phone.** Hobby-tier function cold starts are the dominant perceived latency, not Postgres. Mitigate with RSC streaming and a `loading.tsx` skeleton for `/week/[weekStart]`, not with query tuning.
4. **`cardio_sessions` is the only unbounded table.** It is also the only one with a surrogate key. Its `(user_id, session_date)` index is what keeps week queries flat.

---

## Anti-Patterns

### Anti-Pattern 1: Treating `middleware.ts` as the authorization boundary

**What people do:** Gate routes in middleware and let pages assume a user exists.
**Why it's wrong:** Middleware is a convenience redirect. It can be bypassed, it does not protect Server Actions, and it says nothing about *which rows* a user may read. The boundary is RLS in Postgres; the second line is `requireUser()` in `(app)/layout.tsx` and at the top of every Server Action.
**Do this instead:** Middleware refreshes the session and redirects for UX. Authorization is RLS. Every Server Action independently re-derives `user.id` from the verified session.

### Anti-Pattern 2: `new Date()` on the server to decide "today"

**What people do:** `const today = new Date().toISOString().slice(0, 10)` in a Server Component or Server Action.
**Why it's wrong:** Vercel runs with `TZ=UTC`. A workout logged at 7pm Eastern is filed under the next day — and because it is only wrong for part of each day, it survives casual testing and then corrupts a week of data.
**Do this instead:** `todayIn(profile.timezone)` for server-side defaults; an explicit, user-visible `IsoDate` for every mutation. Ban `toISOString()` outside `lib/domain/week.ts` with an ESLint rule.

### Anti-Pattern 3: Deriving `day_type` at read time

**What people do:** Drop the column and compute `isTrainingDay(workout_label)` wherever it is needed.
**Why it's wrong:** The derivation is lossy in exactly the cases that matter — active recovery, cardio-only, a travel day labelled "walk". Worse, the heuristic lives in several places and the function's behaviour silently rewrites history when it changes. Last week's dashboard changes because you edited a keyword list.
**Do this instead:** The column is the truth. Inference runs once, at write time, as a *default*. `day_type_overridden` records whether the human has spoken.

### Anti-Pattern 4: Raw Supabase calls in components

**What people do:** `const supabase = await createClient()` inside `page.tsx` because it is one table and one line.
**Why it's wrong:** Table names, column names and filter predicates leak across dozens of files. The timezone and week-boundary rules get re-derived ad hoc. Changing a column becomes a grep. CLAUDE.md names this as a convention precisely because it is the easiest one to erode.
**Do this instead:** `lib/db/*` is the only module that names a table, enforced by the `no-restricted-imports` rule above.

### Anti-Pattern 5: Adding RLS policies without enabling RLS

**What people do:** Write the `create policy` statements, see them in the dashboard, and move on.
**Why it's wrong:** Without `alter table … enable row level security`, policies are completely inert and the table is readable and writable by anyone holding the publishable key — which ships to the browser. Everything works, so nothing alerts you. This is strictly more dangerous than the opposite mistake (RLS on, no policy), which at least fails loudly-ish by returning zero rows.
**Do this instead:** `enable row level security` is the first line of every table's RLS block. Assert zero `rls_disabled_in_public` findings from the Supabase Security Advisor as a per-phase gate.

### Anti-Pattern 6: Reading the theme in JS to colour a chart

**What people do:** `useTheme()` → ternary → hex string into a Recharts prop.
**Why it's wrong:** Undefined during SSR and first paint, so it flashes; forces client rendering; re-renders every chart on theme change.
**Do this instead:** CSS custom properties redefined under `.dark`, passed to Recharts as `var(--…)`. The browser recolours at paint time with no React involvement.

### Anti-Pattern 7: Returning a fresh `NextResponse` from middleware

**What people do:** Build and return a new response after calling Supabase, discarding `supabaseResponse`.
**Why it's wrong:** The refreshed auth cookies were written onto `supabaseResponse`. Dropping them means the next request presents a stale token. Symptom: intermittent, unreproducible logouts.
**Do this instead:** Return `supabaseResponse`, or copy its cookies onto whatever response you build. And run no code between `createServerClient` and `getClaims()`.

---

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---|---|---|
| Supabase Auth (Google OAuth) | `createBrowserClient().auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${origin}/auth/callback` } })` → `app/auth/callback/route.ts` runs `exchangeCodeForSession(code)` | Register the exact redirect URLs (localhost, preview, production) in the Supabase dashboard allow-list. Validate the `next` param is a relative path before redirecting — it is an open-redirect vector. In production honour `x-forwarded-host`. |
| Supabase Auth (magic link) | `signInWithOtp({ email, options: { emailRedirectTo } })` → `app/auth/confirm/route.ts` runs `verifyOtp({ token_hash, type })` | The modern flow uses `token_hash` + `type`, **not** `exchangeCodeForSession`. Requires editing the Supabase email template to emit `{{ .TokenHash }}`. The default email template points at the legacy flow and will not work with this handler. |
| Supabase Postgres | PostgREST via `@supabase/ssr` with the user's JWT, role `authenticated` | Never the secret/service key. Types via `supabase gen types typescript --linked > src/lib/types/database.ts`, regenerated as a step in every migration phase. |
| Vercel | Git push → build. Node 24 pinned via `.nvmrc` + `engines`. | Set the project region to match the Supabase region. `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are the only env vars; both are public by design. |
| Vercel Cron | `GET /api/keepalive` every 3 days | Guard with a `CRON_SECRET` header. Purely to defeat the Supabase inactivity pause. |

### Internal Boundaries

| Boundary | Communication | Notes |
|---|---|---|
| Components ↔ `lib/db` | Direct async function calls from Server Components and Server Actions | The only sanctioned data path. ESLint-enforced. |
| `lib/db` ↔ `lib/supabase` | Direct import | The only module permitted to import a Supabase client factory. |
| `lib/domain` ↔ anything | Pure function calls, zero imports | No Supabase, no Next.js, no React. Keeps week math and inference unit-testable without a database. |
| Client islands ↔ Server Actions | `<form action>` / `useActionState` | Props crossing this boundary must be serialisable. Never pass a Supabase client or a `Date` across it — pass `IsoDate` strings. |
| `lib/validation` ↔ forms + actions | Shared zod schemas | One schema drives client-side hints and server-side enforcement; the server never trusts the client's validation. |

---

## Build Order — Vertical Slices

Each slice ships an end-to-end capability the developer can use on their phone that evening. Migrations land *with* the feature that needs them, never as a "build the schema" phase — a schema with no consumer cannot be verified.

```
S0 Walking skeleton
 └─> S1 Sign in and stay signed in
      └─> S2 Set and see this week's targets          ← week routing established
           ├─> S3 Log a day  ★ CORE VALUE SHIPS
           │    ├─> S4 Log cardio
           │    │    └─> S6 Trends ──┐
           │    └─────────────────────┤
           └─> S5 Close out the week ─┘
                                      └─> S7 Install to home screen (PWA)
                                           └─> S8 Hardening
```

| # | Slice | Ships | Builds | Depends on |
|---|---|---|---|---|
| **S0** | **Walking skeleton** | A deployed URL that renders a themed page and respects the OS light/dark setting | `create-next-app` (TS strict, Tailwind, src/), shadcn/ui init, token layer in `globals.css` (light + `.dark`, incl. `--chart-1..5`), `next-themes` + `suppressHydrationWarning`, Supabase project + CLI + empty migration, Vercel deploy, `.nvmrc`, ESLint boundary rule | — |
| **S1** | **Sign in and stay signed in** | Google OAuth and magic link on phone and laptop; same account both places; sign out | Migration 001 (`profiles` + trigger) and the `profiles` RLS block; `lib/supabase/{server,client,middleware}.ts`; `src/middleware.ts`; `(auth)/sign-in`; `auth/callback`; `auth/confirm` (+ the Supabase email-template edit); `(app)/layout.tsx` gate; `lib/auth.ts` | S0 |
| **S2** | **Set and see this week's targets** | Set training-day and rest-day macros for a week; navigate weeks; `/` lands on the current week | `lib/domain/week.ts` (**the Monday decision**); `public.week_start()`; migration for `day_type` enum + `weekly_targets` + RLS; `/week/[weekStart]` shell with the Mon–Sun grid; `/week/[weekStart]/targets` form + upsert action; prev/next links; `profiles.timezone` in settings | S1 |
| **S3** | **Log a day — ★ core value** | Open a day, log workout label + note + sleep, confirm or override training/rest; the week view shows each day's log beside the target for *that day's type* | Migration for `daily_logs` + RLS; `lib/domain/day-type.ts`; `/day/[date]` form; inline day-type toggle on the week grid (`useOptimistic`); `lib/db/week-view.ts` | S2 |
| **S4** | **Log cardio** | Add and delete multiple cardio sessions on a day; weekly calorie total on the week view | Migration for `cardio_sessions` + RLS + index; add/delete actions (insert/delete, **not** upsert); `lib/domain/rollups.ts` | S3 |
| **S5** | **Close out the week** | Write reflection notes and hydration notes; both visible on the week view | Migration for `weekly_reflections` + RLS; `/week/[weekStart]/reflection` form + upsert action | S2 (parallelisable with S4) |
| **S6** | **See trends across weeks** | Sleep, cardio volume and consistency over the last 12 weeks | `/trends`; `ChartContainer` wrappers; range queries; **verify every chart recolours in dark mode, including axis ticks and grid lines** | S3, S4 |
| **S7** | **Install to home screen** | Installs as a standalone app on iOS and renders correctly in that shell | `app/manifest.ts`; icons incl. maskable; per-scheme `themeColor`; `viewport-fit=cover` + safe-area insets; iOS install hint; service worker only if offline reads are wanted (not required for installability) | S0 (schedule after S3) |
| **S8** | **Hardening and portfolio polish** | A codebase that survives a reviewer | Supabase Security + Performance Advisors clean; anonymous-client zero-rows smoke test across all five tables; `seed.sql` with realistic data; Vercel Cron keepalive; security headers; Lighthouse/a11y at 390px | all |

### Sequencing rationale

- **S2 before S3** because S2 establishes `/week/[weekStart]`, the week grid and `lib/domain/week.ts`. S3 fills those cells in. The reverse order would mean building a day editor with nowhere to show the result.
- **S3 is the deliverable.** PROJECT.md: *"If charts, trends, PWA install, and everything else fail, the weekly view showing targets next to what actually happened must work."* S3 is the last slice required for that sentence to be true. Everything after it is upside.
- **Each slice carries its own migration.** This keeps RLS verifiable per phase — a table with no feature has no query to prove the policy works, and "add RLS later" is how tables ship without it.
- **S5 is parallel to S4.** Both only need S2's week routing. Sequence by whichever is wanted more that week.
- **S6 last among the features** because charts need real multi-week data to look like anything, and the Recharts-dark-mode verification is easier to debug when the data pipeline is already trusted.
- **S7 late** because installability is pure packaging; nothing depends on it and it is the cheapest thing to defer if time runs out.

### Research flags for the roadmap

| Slice | Likely needs its own research pass |
|---|---|
| S1 | **Yes.** Magic-link template editing (`{{ .TokenHash }}`), the redirect allow-list across localhost/preview/production, and the `getClaims()` vs `getUser()` choice are all easy to get subtly wrong. |
| S6 | **Yes.** Recharts 3 ↔ shadcn chart selector drift is unresolved at the markup level (MEDIUM confidence above). Budget a verification pass. |
| S7 | **Yes.** iOS standalone-mode quirks (safe areas, status-bar colour, no `beforeinstallprompt` on Safari) are the fiddliest part of the project. |
| S2–S5 | No. Standard App Router forms plus upsert. The patterns above are sufficient. |

---

## Sources

**Verified — HIGH confidence**

- Supabase, Server-Side Auth for Next.js — three-client pattern, `getAll`/`setAll` cookie methods, the "run no code between `createServerClient` and `getClaims()`" warning, "never trust `getSession()` in server code" — https://supabase.com/docs/guides/auth/server-side/nextjs
- Supabase, Row Level Security — `CREATE POLICY` syntax for all four commands, `USING` vs `WITH CHECK`, "once RLS is enabled, no data is accessible … until you create policies", "a table in an exposed schema without RLS is readable and writable by any role with a grant on it", "to perform an UPDATE operation, a corresponding SELECT policy is required", `(select auth.uid())` wrapping, `to authenticated` role specification, `service_role` `bypassrls` — https://supabase.com/docs/guides/database/postgres/row-level-security
- Supabase, RLS performance — index the columns policies filter on; `initPlan` caching from `(select …)` — https://supabase.com/docs/guides/database/postgres/row-level-security-performance
- Supabase, Managing User Data — `handle_new_user()` trigger with `security definer set search_path = ''` — https://supabase.com/docs/guides/auth/managing-user-data
- Supabase, `default auth.uid()` on a `user_id` column, shown in official table-creation examples — https://supabase.com/docs/guides/ai-tools/byo-mcp
- Supabase JS, `.upsert()` — `onConflict` takes comma-separated UNIQUE columns; primary keys must be included in `values`; rows not returned unless `.select()` is chained — https://supabase.com/docs/reference/javascript/upsert
- Supabase, Google social sign-in — `app/auth/callback/route.ts` with `exchangeCodeForSession` and `x-forwarded-host` handling — https://supabase.com/docs/guides/auth/social-sign-in/auth-google
- Supabase, email token exchange — `app/auth/confirm/route.ts` with `verifyOtp({ token_hash, type })` and safe `next` validation — https://supabase.com/docs/guides/auth/passwords
- PostgreSQL, Generated Columns — generation expressions must use only immutable functions and cannot reference other generated columns — https://www.postgresql.org/docs/current/ddl-generated-columns.html
- Next.js, Server Actions / mutating data — `revalidatePath` before `redirect`; model expected errors as return values with `useActionState` — https://nextjs.org/docs/app/getting-started/mutating-data
- Next.js, PWA guide — `app/manifest.ts` with `MetadataRoute.Manifest`, service worker registration, `next dev --experimental-https` for local testing — https://nextjs.org/docs/app/guides/progressive-web-apps
- next-themes — `attribute="class"`, `suppressHydrationWarning` on `<html>` is required, `defaultTheme="system"`, `enableSystem`, `disableTransitionOnChange` — https://github.com/pacocoursey/next-themes
- shadcn/ui Chart — `ChartConfig` `color` vs `theme: { light, dark }`, `var(--color-KEY)` convention, `--chart-1..5` redefined under `.dark` — https://ui.shadcn.com/docs/components/chart
- shadcn/ui `chart.tsx` source — `const THEMES = { light: "", dark: ".dark" }` and the `ChartContainer` recharts selector string — https://raw.githubusercontent.com/shadcn-ui/ui/main/apps/v4/registry/new-york-v4/ui/chart.tsx
- Current versions as of 2026-12-29 (`npm view`): `next` 16.5.3 (project pins 15), `@supabase/ssr` 0.12.7, `@supabase/supabase-js` 2.121.0, `recharts` 3.11.3 (React 19 in peer deps), `next-themes` 0.4.6

**Verified — MEDIUM confidence**

- `date_trunc('week', …)` truncates to **Monday** (ISO 8601), independent of locale. Consistent across multiple sources; not stated explicitly in the PostgreSQL function reference. The design does not depend on it beyond the `public.week_start()` helper, which is trivially testable — https://www.postgresql.org/docs/current/functions-datetime.html, https://learnsql.com/blog/postgresql-group-by-week/
- `date_trunc(text, timestamp)` is IMMUTABLE while `date_trunc(text, timestamptz)` is STABLE (it depends on the session `TimeZone`). Hence the explicit `d::timestamp` cast in `public.week_start()` — https://www.postgresql.org/message-id/15677.1096671183@sss.pgh.pa.us
- Recharts 3 changed axis-tick markup and in places sets `fill` as an inline style, which can defeat shadcn's `[&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground` selector. shadcn's "Support Recharts v3" issue (#7669) was closed 2026-03-23, but the selector set on `main` still targets some v2 shapes. **Verify by eye in S6.** — https://github.com/shadcn-ui/ui/issues/7669
- Supabase free-tier projects pause after **one week** of inactivity; any API request resets the timer. Consistent across multiple 2026 secondary sources; not re-verified against Supabase's own pricing page — https://supabase.com/docs/guides/platform/going-into-prod
- Next.js 16 renames `middleware.ts` → `proxy.ts` (codemod `npx @next/codemod@canary middleware-to-proxy`), with `middleware.ts` deprecated but still accepted. **Not applicable while pinned to Next 15**, but it is the first thing to change on a Next 16 upgrade and the Supabase docs already use the new terminology — https://nextjs.org/blog/next-16

**Not verified**

- The full DDL and RLS block above was **not executed** against a live Postgres instance — no local `psql` and no running Docker daemon in this environment. Syntax follows official Supabase and PostgreSQL documentation, but the first migration run should be treated as the verification step. The two statements most worth watching are the `check (week_start = public.week_start(week_start))` constraints (function volatility) and the composite-PK upserts (`onConflict` column list must match the constraint exactly).

---
*Architecture research for: single-user weekly fitness planner/tracker (Next.js 15 App Router + Supabase)*
*Researched: 2026-12-29*
