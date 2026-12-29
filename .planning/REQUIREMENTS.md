# Requirements: MacroWeek

**Defined:** 2026-12-29
**Core Value:** At a glance, know how this week is going against the targets you set for it.

## Terminology

MacroWeek uses its own vocabulary. Bodyweight behaviour is modelled on an existing iPhone
app's approach, but **none of that app's terminology appears anywhere in the product** —
not in UI copy, route names, component names, or marketing text.

| Concept | MacroWeek term | Notes |
|---|---|---|
| The smoothed bodyweight figure | **Baseline** | The primary, large number. "Your baseline is 182.9 lb." |
| A single raw weigh-in | **Scale reading** | Secondary, small. The pair "scale reading vs. baseline" carries the whole idea |
| Rate of bodyweight change | **Weekly rate** | e.g. "−0.6 lb/week". Plain and non-motivational by design |
| Change vs. 30 days ago | **30-day change** | The shaded band on the chart |
| The smoothing algorithm | *(internal only)* | "exponentially-weighted moving average" is fine in code and technical docs; never in UI copy |

Also banned from user-facing copy: streak language, "plateau" framing, and any phrasing
that implies a measurement the app does not have (see Out of Scope).

## v1 Requirements

### Authentication

- [ ] **AUTH-01**: User can sign in with Google on both phone and laptop and see the same data
- [ ] **AUTH-02**: User stays signed in across browser refresh, app restart, and days of inactivity
- [ ] **AUTH-03**: User can sign out from a route reachable in standalone PWA mode (no browser back button)
- [ ] **AUTH-04**: Public signup is closed server-side — `POST /auth/v1/signup` returns non-200, verified by `curl`

### Week shell and targets

- [ ] **WEEK-01**: User can set macro targets for a week — carbs, fat, protein, fiber in grams — with separate values for training days and rest days
- [ ] **WEEK-02**: User can set the number of training days planned for a week
- [ ] **WEEK-03**: User can navigate to the previous or next week
- [ ] **WEEK-04**: Opening the app lands on the current Monday-start week, correct for the user's local timezone at any hour of the day
- [ ] **WEEK-05**: A new week's targets prefill from the most recent week that has them, so week 2 onward needs no re-entry
- [ ] **WEEK-06**: User can see all seven days of a week on one screen, each day's log beside the target for that day's type

### Daily log

- [ ] **LOG-01**: User can log the workout for a day as a label plus an optional free-text note
- [ ] **LOG-02**: User can pick a workout label in one tap from their own recently-used labels
- [ ] **LOG-03**: A day is marked training or rest, defaulted from its workout label
- [ ] **LOG-04**: User can override a day's type manually, after which editing the label no longer changes it
- [ ] **LOG-05**: User can log sleep hours in 0.25h steps without opening a keyboard
- [ ] **LOG-06**: User can rate sleep quality 1–5 in one tap
- [ ] **LOG-07**: User can edit any past day, not just today
- [ ] **LOG-08**: A log entry survives a failed request — the value stays on screen with a visible unsaved state and a retry

### Cardio

- [ ] **CARDIO-01**: User can add a cardio session to a day with calories burned and a label
- [ ] **CARDIO-02**: User can optionally record the session's duration in minutes
- [ ] **CARDIO-03**: User can add more than one cardio session to the same day
- [ ] **CARDIO-04**: User can delete a cardio session and undo that deletion
- [ ] **CARDIO-05**: User can see the week's total cardio on the week view

### Bodyweight

- [ ] **WEIGHT-01**: User can log a scale reading for a day, prefilled with their last reading so it is adjusted rather than typed
- [ ] **WEIGHT-02**: User sees their baseline as the primary figure, with the day's scale reading shown secondary
- [ ] **WEIGHT-03**: User can see their weekly rate of change
- [ ] **WEIGHT-04**: User can see their 30-day change, including the shaded band on the chart
- [ ] **WEIGHT-05**: The baseline degrades gracefully across missing days rather than breaking or implying false precision
- [ ] **WEIGHT-06**: User can view weights in pounds or kilograms

### Weekly reflection

- [ ] **REFLECT-01**: User can write free-text reflection notes for a week
- [ ] **REFLECT-02**: User can write hydration notes for a week
- [ ] **REFLECT-03**: User can see last week's reflection while writing this week's

### Trends

- [ ] **TREND-01**: User can see weekly average sleep across recent weeks with a rolling average
- [ ] **TREND-02**: User can see cardio volume across recent weeks, broken down by label
- [ ] **TREND-03**: User can see training days logged against training days planned
- [ ] **TREND-04**: User can see how many days of each week were logged, out of seven
- [ ] **TREND-05**: User can see their baseline over time, with scale readings plotted behind it
- [ ] **TREND-06**: Charts degrade honestly by data volume — no chart under 2 weeks, no rolling average under 4

### App shell

- [ ] **APP-01**: User can install the app to a phone home screen and launch it standalone
- [ ] **APP-02**: The app follows the OS light/dark setting, with no flash of the wrong theme on load
- [ ] **APP-03**: User can override the theme independently of the OS setting
- [ ] **APP-04**: User can set their timezone, seeded automatically on first sign-in
- [ ] **APP-05**: User can export all their data as CSV and JSON

## v2 Requirements

Acknowledged and deliberately deferred. Not in the current roadmap.

### Bodyweight (deferred layers)

- **WEIGHT-V2-01**: User can set a goal weight broken into incremental milestones, credited off their best reading
- **WEIGHT-V2-02**: User can see projected weight on a chosen future date at the current rate
- **WEIGHT-V2-03**: User can see how many weeks remain until a target weight
- **WEIGHT-V2-04**: User can set a weekly commitment rate and see actual rate against it

### Auth

- **AUTH-V2-01**: User can sign in with a 6-digit email code (requires custom SMTP; preferred over a clickable link, which email scanners consume)

### Logging depth

- **LOG-V2-01**: User can record bed and wake times, unlocking sleep-consistency metrics
- **LOG-V2-02**: User can log structured exercises with sets, reps, and load
- **REFLECT-V2-01**: User can rate hydration 1–5 for the week, making it plottable

### Offline

- **APP-V2-01**: App shell works offline via a service worker
- **APP-V2-02**: Writes queue locally and sync when back online (last-write-wins is *correct* here, since there is one user)

## Out of Scope

Explicitly excluded. Documented to prevent scope creep and to stop these resurfacing.

| Feature | Reason |
|---------|--------|
| Daily food / macro intake logging | Macros are targets, not a diary. Intake logging needs a food database, barcode scanning, and portion math — a different product. |
| **Progress bars or percentages against macro targets** | There is no intake data. A bar at 0% is not neutral; it implies a measurement that does not exist. **The single most likely way this app could accidentally lie.** Targets render as plain numbers. |
| Streak counters | Documented to backfire — guilt on break, sharp drop in return rates after a reset — and hostile to a weekly reflection that is supposed to be honest. Use "days logged: 5/7". |
| Composite "readiness" or wellness scores | Invents a number from inputs that do not justify it. |
| Goal weight, milestones, and weight projections (v1) | Deferred to v2, not refused. The chosen v1 scope is the smoothing behaviour — baseline, weekly rate, 30-day change — which is the part that defuses scale anxiety. Goals add a concept MacroWeek currently lacks entirely. |
| Automatic weight import from Apple Health | **Impossible by construction** — HealthKit has no web-accessible API and would require a native iOS app. Scale readings are entered manually; the UX is designed around that (prefill from last reading). |
| Wearable / Strava / Garmin sync | Same platform constraint for Apple Health; others are real but large. The boundary most likely to cause genuine pain — revisit only if manual sleep entry proves to be what actually gets skipped. |
| Payments or subscriptions | No value to a single-user tool or a portfolio piece. |
| Public signup, social features, sharing, feeds, coaching | Single-user by design. |
| Native mobile apps | The installable PWA covers the phone use case at a fraction of the cost. |
| Push notifications and reminders | Requires a service worker and web-push plumbing for a habit the app cannot actually enforce. |
| Daily hydration glass-counting | Documented high abandonment. Hydration is a weekly qualitative note, kept off the trends view. |
| Rest timers, exercise libraries, rich-text notes | Not what the tool is for. |
| Seeded demo rows in the production database | The single user's real data *is* the portfolio artifact. Seed data is local-development only and never applied to production, where it would pollute real trends. |
| Any terminology borrowed from the reference bodyweight app | MacroWeek uses its own vocabulary (see Terminology). |

## Traceability

Populated during roadmap creation (2026-12-29). Phase numbers refer to `.planning/ROADMAP.md`.
Research-document labels map as: Phase 1 = P0a, Phase 2 = P0b, Phase 3 = P1, Phase 4 = P2,
Phase 5 = P3, Phase 6 = P4, Phase 7 = P5, Phase 8 = P6, Phase 9 = P7, Phase 10 = P8.

| Requirement | Phase | Status |
|-------------|-------|--------|
| AUTH-01 | Phase 3 - Sign in and stay signed in | Pending |
| AUTH-02 | Phase 3 - Sign in and stay signed in | Pending |
| AUTH-03 | Phase 3 - Sign in and stay signed in | Pending |
| AUTH-04 | Phase 3 - Sign in and stay signed in | Pending |
| WEEK-01 | Phase 4 - Week shell and targets | Pending |
| WEEK-02 | Phase 4 - Week shell and targets | Pending |
| WEEK-03 | Phase 4 - Week shell and targets | Pending |
| WEEK-04 | Phase 4 - Week shell and targets | Pending |
| WEEK-05 | Phase 4 - Week shell and targets | Pending |
| WEEK-06 | Phase 5 - Log a day (CORE VALUE) | Pending |
| LOG-01 | Phase 5 - Log a day (CORE VALUE) | Pending |
| LOG-02 | Phase 5 - Log a day (CORE VALUE) | Pending |
| LOG-03 | Phase 5 - Log a day (CORE VALUE) | Pending |
| LOG-04 | Phase 5 - Log a day (CORE VALUE) | Pending |
| LOG-05 | Phase 5 - Log a day (CORE VALUE) | Pending |
| LOG-06 | Phase 5 - Log a day (CORE VALUE) | Pending |
| LOG-07 | Phase 5 - Log a day (CORE VALUE) | Pending |
| LOG-08 | Phase 5 - Log a day (CORE VALUE) | Pending |
| CARDIO-01 | Phase 6 - Log cardio | Pending |
| CARDIO-02 | Phase 6 - Log cardio | Pending |
| CARDIO-03 | Phase 6 - Log cardio | Pending |
| CARDIO-04 | Phase 6 - Log cardio | Pending |
| CARDIO-05 | Phase 6 - Log cardio | Pending |
| WEIGHT-01 | Phase 5 - Log a day (CORE VALUE) | Pending |
| WEIGHT-02 | Phase 8 - Trends and bodyweight over time | Pending |
| WEIGHT-03 | Phase 8 - Trends and bodyweight over time | Pending |
| WEIGHT-04 | Phase 8 - Trends and bodyweight over time | Pending |
| WEIGHT-05 | Phase 5 - Log a day (CORE VALUE) | Pending |
| WEIGHT-06 | Phase 5 - Log a day (CORE VALUE) | Pending |
| REFLECT-01 | Phase 7 - Close out the week | Pending |
| REFLECT-02 | Phase 7 - Close out the week | Pending |
| REFLECT-03 | Phase 7 - Close out the week | Pending |
| TREND-01 | Phase 8 - Trends and bodyweight over time | Pending |
| TREND-02 | Phase 8 - Trends and bodyweight over time | Pending |
| TREND-03 | Phase 8 - Trends and bodyweight over time | Pending |
| TREND-04 | Phase 8 - Trends and bodyweight over time | Pending |
| TREND-05 | Phase 8 - Trends and bodyweight over time | Pending |
| TREND-06 | Phase 8 - Trends and bodyweight over time | Pending |
| APP-01 | Phase 9 - Install to home screen | Pending |
| APP-02 | Phase 2 - Foundations and gates | Pending |
| APP-03 | Phase 4 - Week shell and targets | Pending |
| APP-04 | Phase 4 - Week shell and targets | Pending |
| APP-05 | Phase 10 - Hardening and portfolio polish | Pending |

**Coverage:**
- v1 requirements: 43 total
- Mapped to phases: 43 (100%)
- Unmapped: 0
- Duplicates (mapped to more than one phase): 0

Phase 1 (Scaffold and first deploy) intentionally carries no requirement — it ships a
deployed surface and a correct dependency set, neither of which is a user-observable v1
requirement. Its value is verified by its own success criteria.

**Milestone boundary:** after Phase 5. PROJECT.md's Core Value sentence is true at that
point; Phases 6-10 are upside.

---
*Requirements defined: 2026-12-29*
*Last updated: 2026-12-29 after roadmap creation (traceability populated, 43/43 mapped)*
