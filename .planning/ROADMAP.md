# Roadmap: MacroWeek

## Overview

MacroWeek gets to its Core Value — *at a glance, know how this week is going against the targets you set for it* — in five phases, and spends the next five earning upside. The first two phases buy structural safety: a live URL with a keep-alive on it from day one, then a date module, a touch-sized design system, a theme token layer, and the CI gates that make the project's #1 risk (calendar dates) a compile error instead of a discipline problem. Phase 3 gates access to exactly one Google account and proves, with `curl`, that nobody else can get in. Phase 4 makes a week an addressable, bookmarkable thing with targets attached. **Phase 5 is the deliverable** — the week screen showing each day's log beside the target for that day's type — and the milestone boundary sits immediately after it. Everything from Phase 6 on is additive: cardio sessions, the weekly reflection, trends and bodyweight over time, home-screen install, and a hardening pass that survives a reviewer.

This structure is adopted close to verbatim from `.planning/research/SUMMARY.md` § Build Order (P0–P8), with P0 split into two phases per the post-synthesis decision, and bodyweight (the smoothing layer only) folded into the daily-log and trends phases.

**Phase label mapping to research:** Phase 1 = P0a, Phase 2 = P0b, Phase 3 = P1, Phase 4 = P2, Phase 5 = P3, Phase 6 = P4, Phase 7 = P5, Phase 8 = P6, Phase 9 = P7, Phase 10 = P8.

## Phases

**Phase Numbering:**

- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [ ] **Phase 1: Scaffold and first deploy** - A live URL on day one, on the right Node, that will still be live in a month
- [ ] **Phase 2: Foundations and gates** - Date module, touch-sized design system, theme tokens, and the CI gates that stop silent breakage
- [ ] **Phase 3: Sign in and stay signed in** - Google OAuth on phone and laptop; signup provably closed server-side
- [ ] **Phase 4: Week shell and targets** - A week is addressable, navigable, and has training-day and rest-day numbers attached
- [ ] **Phase 5: Log a day** - ★ CORE VALUE — the week screen shows each day's log beside the target for that day's type
- [ ] **Phase 6: Log cardio** - Multiple sessions per day, deletable with undo, totalled on the week screen
- [ ] **Phase 7: Close out the week** - Reflection and hydration notes, with last week's visible while writing this week's
- [ ] **Phase 8: Trends and bodyweight over time** - Four week-over-week charts plus baseline, weekly rate, and 30-day change
- [ ] **Phase 9: Install to home screen** - Launches standalone from an iOS home screen with no dead-end screens
- [ ] **Phase 10: Hardening and portfolio polish** - Advisors clean, exports work, a codebase that survives a reviewer

## Phase Details

### Phase 1: Scaffold and first deploy

**Goal**: A live, correctly-pinned URL exists in the first sitting — and it will still be live a month from now
**Mode:** mvp
**Depends on**: Nothing (first phase)
**Requirements**: None — pure foundation. No v1 requirement becomes user-observable here; the deliverable is a deployed surface and a dependency set that does not fail on day zero.
**Success Criteria** (what must be TRUE):

  1. A public HTTPS URL serves the app, and a route handler on it reports a `process.version` beginning `v24.` — agreeing with both `engines.node` and `.nvmrc`.
  2. `npm ci` on a fresh clone completes with no peer-dependency failures, resolving `typescript` to 6.0.3 and `@types/node` to 24.x (never TS 7, never `@types/node` 26.x).
  3. The keep-alive cron has executed successfully against production at least twice, each run performing a genuine Postgres write to `keep_alive`, and an independent free uptime monitor reports the URL up.
  4. A request to the keep-alive route without the correct `CRON_SECRET` is rejected, and the secret key prefix appears nowhere in the client bundle.
  5. Migration 001 is applied and `keep_alive` has row level security **enabled with no policies**, so a client holding only the publishable key reads zero rows from it.

**Plans**: 5 plans

Plans:
**Wave 1**

- [x] 01-01-PLAN.md — D-01 credential collection checkpoint + local Node switch to 24.x

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 01-02-PLAN.md — Next.js 16 scaffold + pinned Version Pin Table + package legitimacy checkpoint

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 01-03-PLAN.md — Public GitHub repo (D-03) + stub keep-alive route + first Vercel deploy + region read-back

**Wave 4** *(blocked on Wave 3 completion)*

- [x] 01-04-PLAN.md — Region-matched Supabase project + migration 001 (RLS, no policies) + admin.ts + [BLOCKING] db push

**Wave 5** *(blocked on Wave 4 completion)*

- [x] 01-05-PLAN.md — Vercel Cron + uptime monitor + full verification sweep + dated criterion-3 deferral

Notes: Supabase project must be created in the **same region as the Vercel project**. Answer "No" to both the React Compiler and Cache Components prompts in `create-next-app` (D-J). `src/lib/supabase/admin.ts` is established here as the one sanctioned secret-key module — `import "server-only"` as its first line, imported by exactly one route (D9/D-I).

### Phase 2: Foundations and gates

**Goal**: Nothing can silently break after this — the Monday rule, the 44px floor, and the theme layer become structural rather than disciplinary
**Mode:** mvp
**Depends on**: Phase 1
**Requirements**: APP-02
**Success Criteria** (what must be TRUE):

  1. Opening the deployed URL on a phone set to dark mode renders dark immediately, with no flash of a light screen before hydration, and flipping the OS setting flips the app without a reload.
  2. The week module returns the same Monday for the same calendar day under `TZ=America/Los_Angeles`, `TZ=UTC`, and `TZ=Pacific/Kiritimati` at both 00:30 and 23:30 local — and passing a `Date` where an `IsoDate` is expected fails `npm run typecheck`.
  3. **The pgTAP harness is proven by a deliberately broken policy turning a test red** in CI, and reverting the break turns it green again.
  4. Every interactive control in the installed component set measures at least 44px tall at a 390px viewport, and focusing a text input on a real iPhone does not zoom the page.
  5. CI fails the build on any of: `weekStartsOn` anywhere in `src/`, `.toISOString()` followed by `slice`/`split`, a Supabase client imported outside `src/lib/db/*`, a deprecated `@supabase/auth-helpers-*` import, or `engines.node` disagreeing with `.nvmrc`.

**Plans**: 8 plans

Plans:
**Wave 1**

- [x] 02-01-PLAN.md — Static gates, Node 24.15 floor, CI workflow with the `gate` job

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 02-02-PLAN.md — Monday-start week module, tested in three time zones
- [x] 02-03-PLAN.md — Local Supabase, pgTAP tests, broken-policy proof

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 02-04-PLAN.md — Package review checkpoint, component install, theme, public page, browser tests (APP-02)

**Wave 4** *(blocked on Wave 3 completion)*

- [x] 02-05-PLAN.md — Component test page: buttons, text fields and choices at 44/48px

**Wave 5** *(blocked on Wave 4 completion)*

- [x] 02-06-PLAN.md — Overlays, calendar and messages on the test page

**Wave 6** *(blocked on Wave 5 completion)*

- [x] 02-07-PLAN.md — Vercel release check and proof that it blocks (user checkpoint, D-12)
- [ ] 02-08-PLAN.md — iPhone checks on the live site (user checkpoint)
**UI hint**: yes

Notes: `next-themes` with **`attribute="class"`** is load-bearing, not cosmetic — `data-theme` silently keeps light-mode colours in every chart (Phase 8). Theme tokens are oklch in `@theme inline` inside `globals.css`, including `--chart-1..5`, defined for light and under `.dark`. Base UI is confirmed over Radix (`shadcn init --base base`); the 30-minute hands-on validation of `calendar`, `select`, and `drawer` at 390px is a **task in this phase, not an open research question** (D-F resolved). Scope: a short verification pass against `.planning/research/STACK.md` is likely sufficient — not a full `--research-phase`.

### Phase 3: Sign in and stay signed in

**Goal**: One Google account reaches the app from both devices, and nobody else can get in
**Mode:** mvp
**Depends on**: Phase 2
**Requirements**: AUTH-01, AUTH-02, AUTH-03, AUTH-04
**Success Criteria** (what must be TRUE):

  1. Signing in with Google on a phone and then opening the app on a laptop shows the same account and the same data.
  2. The session survives a browser refresh, an app restart, and days of inactivity without re-authenticating — and never produces an unexplained sign-out.
  3. `curl -X POST "$SUPABASE_URL/auth/v1/signup"` **returns non-200**.
  4. Sign-out is reachable from an in-app route that needs no browser chrome, and lands back on the sign-in screen.
  5. Visiting any app route while signed out redirects to sign-in — identically from localhost, a Vercel preview URL, and production.

**Plans**: TBD
**UI hint**: yes

Notes: **Research flag — `--research-phase 3`.** The redirect allow-list across localhost/preview/production, `getClaims()` vs `getUser()`, the Next 16 `proxy.ts` shape with `setAll(cookiesToSet, headers)`, and the Google Console vs. Supabase allow-list split are each easy to get subtly wrong in environment-specific ways. **Ordering trap:** sign in once with your own Google account *before* disabling signups, or you lock yourself out. No magic link (D-G). `profiles.timezone` is seeded here from the client's `Intl.DateTimeFormat().resolvedOptions().timeZone`; making it editable is Phase 4. The test page `/dev/components` moves behind sign-in here (T-2-13).

### Phase 4: Week shell and targets

**Goal**: A week becomes an addressable, navigable thing with training-day and rest-day numbers attached to it
**Mode:** mvp
**Depends on**: Phase 3
**Requirements**: WEEK-01, WEEK-02, WEEK-03, WEEK-04, WEEK-05, APP-03, APP-04
**Success Criteria** (what must be TRUE):

  1. Opening the app at 21:30 local on a Sunday lands on the week that contains that Sunday — not next week — and that week starts on Monday.
  2. Entering carbs, fat, protein, and fiber in grams for training days and separately for rest days, plus how many training days are planned, makes those numbers visible on the week screen; re-opening the form shows them already filled.
  3. Moving to a new week opens a form prefilled from the most recent week that has targets, so week 2 onward needs no re-entry.
  4. `/week/2026-12-28` is bookmarkable and loads that exact week, and previous/next change the URL rather than client state.
  5. Timezone and theme override are both settable on one screen — and the timezone was already correct before being touched.

**Plans**: TBD
**UI hint**: yes

Notes: Targets are **two rows per week** keyed `(user_id, week_start, day_type)`, not eight columns, so the Phase 5 core query is an equi-join. Every week-keyed table carries `CHECK (extract(isodow from week_start) = 1)` (D3). Upsert `onConflict` must match the constraint column-for-column. `/settings` ships minimal and stays minimal: timezone, theme override, sign out — nothing else (D6). Standard App Router forms; skip `--research-phase`.

### Phase 5: Log a day

**Goal**: ★ **CORE VALUE** — the week screen shows what actually happened each day beside what was planned for that kind of day
**Mode:** mvp
**Depends on**: Phase 4
**Requirements**: WEEK-06, LOG-01, LOG-02, LOG-03, LOG-04, LOG-05, LOG-06, LOG-07, LOG-08, WEIGHT-01, WEIGHT-05, WEIGHT-06
**Success Criteria** (what must be TRUE):

  1. All seven days of a week are visible on one 390px screen with no horizontal scrolling, each day's log sitting beside the target for *that day's* type, and any day — past or today — opens for editing from there.
  2. Logging a workout takes one tap on a chip of a previously-used label plus an optional note, and the day flips to training or rest with no second interaction — but once the type has been set by hand, editing the label never moves it again.
  3. Sleep hours go in at 0.25h steps and sleep quality 1–5 with no keyboard appearing at all, and a scale reading arrives prefilled from the last one in the chosen unit (lb or kg) so it is nudged rather than typed.
  4. An entry made at 21:30 local appears under the day it actually happened — confirmed by comparing the screen against memory the following morning — and a save that fails leaves the value on screen with a visible unsaved state and a working retry rather than vanishing.
  5. The baseline holds steady across 3-day and 10-day gaps in scale readings, and reports no figure at all rather than a falsely precise one when there is too little data behind it.

**Plans**: TBD
**UI hint**: yes

Notes: **This is the milestone boundary.** PROJECT.md's Core Value sentence — *"If charts, trends, PWA install, and everything else fail, the weekly view showing targets next to what actually happened must work"* — becomes true at the end of this phase. Everything before it is the minimum needed to make it real; everything after is upside.

The bodyweight smoothing module (exponentially-weighted, gap-aware) is built here as **pure, unit-testable logic**, treated exactly like `week.ts` — fully verifiable without UI. Only the log input and the unit preference surface in this phase; every *read-out* of the smoothed figure lives in Phase 8 (see that phase's note for the reasoning). Recent-label chips are the single highest-leverage feature in the research set, not a polish item. **Narrow research scope:** one question only — Next 16's read-your-writes API (`updateTag` vs `refresh` vs `revalidatePath`, and `revalidateTag`'s new second `cacheLife` argument, D10). 30 focused minutes, answered inside the `mutation()` wrapper so it lives in one place. Not a full `--research-phase`.

### Phase 6: Log cardio

**Goal**: Cardio sessions are recorded as they actually happen — several a day, fixable when wrong — and totalled on the week screen
**Mode:** mvp
**Depends on**: Phase 5
**Requirements**: CARDIO-01, CARDIO-02, CARDIO-03, CARDIO-04, CARDIO-05
**Success Criteria** (what must be TRUE):

  1. Two cardio sessions can exist on the same day — an AM walk and a PM stair session — each with calories burned and a label, and optionally duration in minutes.
  2. Adding a session is a bottom sheet on a phone and a dialog on a laptop with identical content, and double-tapping submit creates one session, not two.
  3. Deleting a session offers an undo that actually restores it, with no confirmation dialog standing in the way.
  4. The week screen shows the week's total cardio alongside the days.

**Plans**: TBD
**UI hint**: yes

Notes: Surrogate PK with **no** date uniqueness — multiple sessions per day is a requirement, not an accident. Insert and delete actions only, **never upsert**. This is the one table where a double-tap creates a real duplicate that no constraint will catch, so disabling submit while pending is load-bearing. Standard patterns; skip `--research-phase`.

### Phase 7: Close out the week

**Goal**: A week ends with something honest written about it, and that writing is readable later
**Mode:** mvp
**Depends on**: Phase 4 (parallel to Phase 6 — sequence by whichever is wanted more that week)
**Requirements**: REFLECT-01, REFLECT-02, REFLECT-03
**Success Criteria** (what must be TRUE):

  1. Reflection notes and hydration notes for a week save on blur with no save button, and survive a reload.
  2. Last week's reflection is visible on screen while this week's is being written.
  3. The week screen shows that a week has a reflection, and reaching it from there is one tap.

**Plans**: TBD
**UI hint**: yes

Notes: Hydration is a qualitative weekly note only — labelled as a question ("How did hydration go this week?") and kept **off** the trends view (D-H). Plain auto-growing `textarea`; no rich text. Standard patterns; skip `--research-phase`.

### Phase 8: Trends and bodyweight over time

**Goal**: Weeks stack up into something readable — including whether bodyweight is actually moving
**Mode:** mvp
**Depends on**: Phase 5, Phase 6
**Requirements**: TREND-01, TREND-02, TREND-03, TREND-04, TREND-05, TREND-06, WEIGHT-02, WEIGHT-03, WEIGHT-04
**Success Criteria** (what must be TRUE):

  1. Weekly average sleep (with a rolling average), cardio volume broken down by label, training days logged against training days planned, and days logged out of seven are each readable across the last 12 weeks.
  2. Under 2 weeks of data no chart renders at all — a plain sentence appears instead — and under 4 weeks no rolling average is drawn.
  3. The baseline reads as the large primary figure with the day's scale reading shown small beside it, and the weekly rate reads as a plain signed number per week.
  4. The baseline is plotted over time with individual scale readings visible behind it, and the 30-day change appears as a shaded band on that chart.
  5. Axis ticks and grid lines are legible in dark mode on a real phone, and the chart bundle does not load on the week screen.

**Plans**: TBD
**UI hint**: yes

Notes: **Research flag — `--research-phase 8`.** Recharts 3 ↔ shadcn chart selector drift is unresolved at the markup level: Recharts 3.10 moved tick text outside `.recharts-cartesian-axis-tick`, so shadcn's `fill-muted-foreground` selector may not match, and `ChartContainer`'s grid overrides are keyed on Recharts emitting a literal `stroke="#ccc"`. Budget an explicit verification pass with a phone in hand, in both themes. Fallback is explicit props. Take the registry pin via `npx shadcn@latest add chart`; never hand-install Recharts.

**Why WEIGHT-02/03/04 live here rather than in Phase 5 or a dedicated phase:** all three are presentations of the same smoothed series, and TREND-05 (baseline over time with scale readings behind it) is already in this phase — splitting them means two partial design passes on one idea instead of one complete pass. WEIGHT-04 explicitly names a chart, and this is the only phase where Recharts enters the bundle; the research is explicit that the chart bundle must stay off the week-view route, which rules out Phase 5. And the baseline and weekly rate are only meaningful across weeks of readings — shipping them in Phase 5 would display a figure computed from one or two readings, which is precisely the false precision WEIGHT-05 forbids. The honest-degradation rule that governs them (TREND-06) also lives here. A dedicated bodyweight phase was considered and rejected: it would either pioneer the chart infrastructure (moving this phase's research flag onto it for no gain) or duplicate it.

### Phase 9: Install to home screen

**Goal**: The app is launched from a phone's home screen rather than found in a browser tab
**Mode:** mvp
**Depends on**: Phase 2 (scheduled after Phase 5)
**Requirements**: APP-01
**Success Criteria** (what must be TRUE):

  1. The app installs to an iOS home screen and launches standalone with no browser chrome.
  2. In standalone mode the status bar colour matches the active theme, and content clears the notch at the top and the home indicator at the bottom in both orientations.
  3. Walking every route in standalone mode finds no dead end — with no browser back button, every screen has an in-app route out.

**Plans**: TBD
**UI hint**: yes

Notes: **Research flag — `--research-phase 9`.** iOS standalone quirks are the fiddliest part of the project and four separate pitfalls here are invisible without a real device: safe-area insets, per-scheme status-bar colour (the manifest's single `theme_color` cannot respond to a media query, so it goes in `metadata`), the absence of `beforeinstallprompt` on Safari, and the absence of a back button. **No service worker in v1** (D2) — installability needs only the native `app/manifest.ts`, and `@serwist/next` would force `next build --webpack`, surrendering Turbopack.

### Phase 10: Hardening and portfolio polish

**Goal**: A stranger can read the codebase, a recruiter can open the link, and the data can leave
**Mode:** mvp
**Depends on**: Phase 3, Phase 4, Phase 5, Phase 6, Phase 7, Phase 8, Phase 9
**Requirements**: APP-05
**Success Criteria** (what must be TRUE):

  1. Supabase's Security and Performance advisors report zero findings — no `rls_disabled_in_public`, no `security_definer_view`.
  2. A client holding only the publishable key and no session reads zero rows from every table, and `auth.users` contains exactly one row.
  3. All data exports from inside the app as both CSV and JSON, and the exported files open with the right numbers under the right dates.
  4. Lighthouse and an accessibility pass are clean at 390px in both themes, and authenticated responses are not cacheable.

**Plans**: TBD

Notes: A checklist phase — PITFALLS' "Looks Done But Isn't" list is already the specification. Skip `--research-phase`. `seed.sql` is local-development only and is **never** applied to the production project (D5).

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10

Phase 7 depends only on Phase 4 and may run in parallel with Phase 6.
Phase 9 depends only on Phase 2 and may be pulled earlier if wanted, but is scheduled after Phase 5.

**Milestone boundary:** after Phase 5. The Core Value sentence in PROJECT.md is true at that point.

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Scaffold and first deploy | 5/5 | Verified, awaiting key replacement |  |
| 2. Foundations and gates | 7/8 | In Progress | - |
| 3. Sign in and stay signed in | 0/TBD | Not started | - |
| 4. Week shell and targets | 0/TBD | Not started | - |
| 5. Log a day | 0/TBD | Not started | - |
| 6. Log cardio | 0/TBD | Not started | - |
| 7. Close out the week | 0/TBD | Not started | - |
| 8. Trends and bodyweight over time | 0/TBD | Not started | - |
| 9. Install to home screen | 0/TBD | Not started | - |
| 10. Hardening and portfolio polish | 0/TBD | Not started | - |

## Coverage

All 43 v1 requirements are mapped to exactly one phase each. No orphans, no duplicates.

| Category | Count | Phases |
|---|---|---|
| Authentication (4) | 4 | Phase 3 |
| Week shell and targets (6) | 5 + 1 | Phase 4 (WEEK-01…05), Phase 5 (WEEK-06) |
| Daily log (8) | 8 | Phase 5 |
| Cardio (5) | 5 | Phase 6 |
| Bodyweight (6) | 3 + 3 | Phase 5 (WEIGHT-01, 05, 06), Phase 8 (WEIGHT-02, 03, 04) |
| Weekly reflection (3) | 3 | Phase 7 |
| Trends (6) | 6 | Phase 8 |
| App shell (5) | 1 + 2 + 1 + 1 | Phase 2 (APP-02), Phase 4 (APP-03, APP-04), Phase 9 (APP-01), Phase 10 (APP-05) |

**Total: 43/43 mapped.**

---
*Roadmap created: 2026-12-29. Adopted from `.planning/research/SUMMARY.md` § Build Order with the P0a/P0b split and the v1 bodyweight smoothing layer folded in.*
