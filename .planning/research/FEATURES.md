# Feature Research

**Domain:** Single-user weekly fitness planner — macro targets + workout log + cardio log + sleep log + weekly reflection (PWA)
**Researched:** 2026-12-29
**Confidence:** MEDIUM-HIGH (UX patterns: HIGH, verified against design-system docs and multiple independent sources; competitor feature inventories: MEDIUM, mostly vendor help docs + review aggregation; "what lifters want weekly": MEDIUM, coach check-in templates are consistent but are marketing artifacts)

**Complexity scale:** S = one sitting. M = one phase. L = multiple phases / its own milestone.

---

## The Central Finding

Every adjacent product in this space converges on the same weekly frame: **planned vs. completed, week over week.** TrainingPeaks' mobile Weekly Snapshot is literally "planned versus completed duration, distance, and TSS." MacroFactor's whole product loop is a weekly comparison of logged intake against weight trend. Coach check-in templates universally reduce to "sessions hit out of sessions planned, average sleep, adherence rate, week-over-week delta."

MacroWeek has the planned half (targets) and the completed half (logs) — but **they do not touch.** There is no intake logging, so macro targets have no "actual" to sit beside. This is the single most important design consequence of the scope boundary and it shapes most recommendations below:

- The targets card is a **reference**, not a comparison. Any progress bar, percentage, or "73% of protein" against a macro target would be fabricating data the app does not have. This is the product's biggest honesty risk.
- The things that *do* have a real planned-vs-actual story are **training days** (intended vs. logged) and, if added, **planned sessions**. Those are where the weekly-review payoff actually lives.
- Everything else in the week view is an **inventory of what happened**, and should be presented as such: honest, scannable, unscored.

The second central finding: in this category, **logging speed is the product.** Strong's entire competitive position versus Hevy is "it logs faster." Habit-tracker research puts the abandonment threshold at roughly ten seconds per log. For a single-user app whose only user is also its developer, a slow log loop does not produce complaints — it produces silent abandonment in week three.

---

## Feature Landscape

### Table Stakes (absence makes the app feel broken)

| Feature | Why Expected | Complexity | Notes / Dependencies |
|---|---|---|---|
| **Opens to today, zero navigation** | Every daily-logging app in the category lands on today. Making the user pick a date before logging is the #1 friction tax. | S | Requires week-boundary logic (Monday) to exist first. Route `/` → current week, today's day pre-selected. |
| **Week-scoped targets, separate training/rest** | Already a stated requirement; it is also the app's reason to exist. Without it there is no "week." | M | Root entity. Everything hangs off `week_start`. |
| **Workout log in ~1–2 taps** | Hevy/Strong set the bar at "tap the prefilled previous value, done." A text field and a save button is 6+ interactions and ~15 seconds. | M | Depends on label history (see Recent-label chips). This is the keystone feature — see Fast Logging section. |
| **Sleep hours entry without a keyboard** | A numeric keyboard covers half an iPhone screen and demands precise taps. One number should be one thumb gesture. | S | Stepper on the day row. No sheet needed. |
| **Multiple cardio sessions per day** | Already a requirement, and single-session-per-day would be immediately wrong (AM walk + PM stairs is normal). | S | Child rows of a day. Forces a list + add pattern rather than a single form field. |
| **Day type (training/rest) defaulted from label, overridable** | Already decided. The feature consequence: the label→day_type mapping must be **persisted per label**, or the default is wrong every time. | S | Depends on label history. Zero taps in the common case is the whole point. |
| **Week view: targets + all 7 days on one screen** | This is the stated Core Value. If nothing else works, this must. | M | Depends on targets + day logs + cardio. |
| **Free-text weekly reflection + hydration notes** | Stated requirement. Also the qualitative half of every coach check-in template. | S | Plain `textarea`. Depends on week record. |
| **Same data on phone and laptop** | Non-negotiable given the stated split (log on phone, review on laptop). | M | Auth + Postgres. Already decided. |
| **Install to home screen, launches standalone** | A browser-tab-only app will not get opened in a gym. The app-switcher icon is the real entry point. | S | Manifest + icons + service worker shell. |
| **Dark theme that is genuinely dark, OS-aware** | Stated requirement, and a real functional need in a dim gym — not a cosmetic one. | S | Design-system level; do it before building screens, not after. |
| **Data survives a failed request** | A log that silently vanishes because the gym basement has no signal destroys trust in one incident. Minimum: optimistic UI + visible unsaved state + retry. | M | Enhances all logging. Full offline-first is a separate, larger thing (see v2). |
| **Editing a past day** | People log retroactively — forgot to log sleep, remembering Tuesday on Wednesday. Write-once logging is broken by design. | S | Comes free from the week strip if days are navigable. |
| **Deleting a cardio session** | The only genuinely common mistake (wrong day, fat-fingered kcal). Needs to be reversible. | S | Use an undo toast, not a confirm dialog — see Fast Logging. |

### Differentiators (what makes this nicer than a spreadsheet)

| Feature | Value Proposition | Complexity | Notes / Dependencies |
|---|---|---|---|
| **Recent-label chips instead of a text field** | *The* differentiator. Workout labels repeat (Push / Pull / Legs / Rest / Active recovery). Rendering the user's own recent labels as large tap targets turns logging into one tap. A spreadsheet cannot do this; Hevy's prefill is the same insight applied to sets. | M | Requires distinct-label history query. Sorted by recency, then frequency. Free-text "+ new label" as the secondary path. |
| **Carry last week's targets forward as the default** | Week 2 onward starts with zero input. Carb-cycling numbers change rarely; re-typing eight grams values every Monday is exactly the spreadsheet tax this app should remove. | S | Depends on a prior week existing. Default-and-edit, never silent-copy-without-showing. |
| **Last week's reflection shown while writing this week's** | Makes notes readable instead of write-only. Nothing in the category does this well — Notion templates bury last week in a database row. Cheapest meaningful insight in the whole app. | S | Depends on reflection + week navigation. |
| **Week strip that doubles as the consistency view** | Seven pills with per-day logged-state dots (workout / cardio / sleep) is simultaneously the date navigator *and* an at-a-glance "what did I miss." One component, two jobs, zero extra screens. | M | Depends on day logs. Fits 390px as 7 fixed pills — no horizontal scroll needed because the app is week-scoped. |
| **Optional cardio duration alongside calories** | Highest-value scope nudge in this document. The user is already reading the machine display; duration costs no extra cognition. Machine kcal is inaccurate and non-comparable across modalities, so **duration is the more trustworthy trend axis**, and kcal/min is a free intensity proxy. Keep it optional so it never blocks a log. | S | Schema addition — decide before the cardio table ships, or it is a migration. |
| **Sleep quality 1–5 tap row** | 8 hours of bad sleep ≠ 8 hours of good sleep. Coach check-ins all carry a subjective biofeedback score for exactly this reason. Five tap targets, no keyboard, ~1 second. Makes the sleep chart interpretable instead of just long. | S | Schema addition — decide before the sleep column ships. |
| **Week-over-week deltas, not just this week** | Every credible review artifact in the category frames metrics as change-from-last-week. "7.2h avg sleep" means little; "7.2h, +0.4 vs last week" is a decision. | S | Depends on ≥2 weeks of data. Graceful degradation needed in week 1. |
| **Screen wake lock while logging** | The screen locking mid-log between sets is a real, specific gym annoyance. `navigator.wakeLock` is a handful of lines. | S | Progressive enhancement; no fallback needed. |
| **CSV / JSON export** | Strong's export is repeatedly cited as a reason serious users choose it. For a personal health-data tool, export is a trust feature and it is one route plus one query. Also a credible portfolio detail. | S | Depends on all data models being settled. |
| **Honest degradation of charts by data volume** | 1 week = no chart; 2–3 weeks = chart without rolling average; 4+ = full. Most personal dashboards render an axis-less two-point line and look broken. | S | Depends on trends view. |

### Anti-Features (deliberately NOT building)

| Feature | Why Requested | Why Problematic Here | Alternative |
|---|---|---|---|
| **Daily food / macro intake logging** | It is the obvious completion of "macro targets." Every adjacent nutrition app has it. | Decided out of scope. Requires a food database, barcode scanning, portion math, and a serving-size editor — a strictly larger product than the one being built, with the slowest logging loop in the category. | Targets are a reference card. The weekly reflection note is where "how did eating go" lives. |
| **Progress bars / percentages against macro targets** | Looks like the natural way to render a target. Visually satisfying. | **There is no intake data.** A bar at 0% or 100% is not neutral — it implies a measurement that does not exist. This is the single most likely way the app accidentally lies. | Render targets as plain large numbers with a `g` unit and a training/rest label. No fill, no ring, no bar. |
| **Structured sets / reps / load / progressive overload** | It is what every workout app does, and the schema is already being designed to permit it. | Decided out of scope. Turns a ~2-tap log into ~15 and converts a weekly dashboard into a training logger — a different product with a different daily rhythm. | Label + optional note. Keep the `workout` row as the future anchor point for set children. |
| **Streak counters** | Standard habit-tracker motivation mechanic; cheap to build. | Documented to backfire: users report guilt and shame on break, and return rates drop sharply after a streak resets. Actively hostile to a product whose weekly reflection is supposed to be honest. | Per-day logged-state dots in the week strip, and a "days logged this week: 5/7" count. Same information, no punishment, no counter to protect. |
| **Push notification reminders to log** | "I'll forget to log." Feels like the fix. | High build cost (web push, VAPID keys, iOS PWA permission quirks, a service-worker push handler) for one user, and missed-day notifications are specifically documented as guilt-generating and abandonment-driving. | Make logging fast enough not to need prodding, and rely on the home-screen icon. If a nudge is ever wanted, a single weekly Sunday reminder is the ceiling. |
| **A composite "readiness" or "week score"** | Whoop-style single number feels like insight and is impressive in a demo. | A score synthesized from three self-reported inputs is invented. Single daily scores are documented to invite reactive behaviour — unnecessary rest or false confidence. | Show the three inputs. Let the reflection note be the synthesis. |
| **Wearable / Apple Health / Whoop / Strava sync** | Would auto-fill sleep and cardio kcal — the two most tedious manual entries. Genuinely the most tempting item on this list. | HealthKit has **no web-accessible API** — it requires a native iOS app, which is explicitly out of scope. Third-party OAuth (Whoop, Garmin, Strava) means an integration surface, token refresh, webhook handling, and rate limits, on a free tier, for one user. | Keep manual entry fast (stepper + prefill + recent values). **This is the scope boundary most likely to cause real pain** — flagged for v2 if manual sleep entry proves to be the thing that gets skipped. |
| **Daily hydration / glass counting** | It is what literally every hydration app does. | Water-tracking apps have documented high abandonment, with per-glass logging cited as the cause; sources recommend it as a temporary 30-day scaffold, not a permanent fixture. Also directly contradicts the user's stated preference. | Weekly hydration note at reflection time. Optionally a 1–5 weekly rating (one tap, and it *does* produce a plottable series without daily logging). |
| **Exercise library / database** | Comes free with most workout trackers. | Pointless without structured logging — the label *is* the unit here, and label chips come from the user's own history, which is strictly better than a generic library. | Recent-label chips. |
| **Rich-text editor for notes** | Nicer-looking notes. | Mobile rich-text editors are a known reliability hole (selection, toolbars, paste, IME). A toolbar in the thumb zone steals space from the thing that matters. | Plain `textarea`, auto-growing, monospace-free, saves on blur. |
| **Realtime subscriptions / pull-to-refresh** | Supabase makes it easy; feels modern. | One user, one device at a time. There is no concurrent writer to sync with. Adds a websocket, a subscription lifecycle, and a class of hydration bug for zero observable benefit. | Server Components + revalidation on mutation. |
| **Seeded demo data in the real app** | Empty-state research genuinely recommends sample data for activation, and it demos better. | This app has exactly one user, and that user's data is the portfolio artifact. Demo rows in the real database pollute the real trends. | Ghosted/dimmed real UI for empty states. If a demo is needed for a portfolio reviewer, that is a separate read-only route or a screenshot set — never rows in the user's tables. |
| **Settings / profile / account management** | Apps have settings pages. | No public signup, no password, no second user, no billing. A settings page would contain exactly one toggle. | Theme follows the OS automatically; put a manual override in a menu, not a page. |
| **Week templates / program planning** | Natural extension of "weekly." | Planning what you *will* do is a second product mode with its own UI, and it competes with the reflection loop for attention. | Carry-forward targets covers 90% of the real need. |
| **Rest timer** | Standard gym-app feature. | Belongs to structured set logging, which is out of scope. The phone is out of the pocket for ~5 seconds per session in this design, not for the whole workout. | None. |

### Notable Gap vs. Category Baseline (requires an explicit scope decision)

**Bodyweight tracking with a smoothed trend line.** Every serious adjacent product has it, and MacroFactor's entire value proposition is built on trend weight filtering daily noise. It is not in PROJECT.md's requirements and not in Out of Scope.

The honest observation: **without bodyweight, the weekly review has no outcome variable — only inputs.** You can see what you did; you cannot see whether it worked. For someone cutting or bulking, that is the question the week is asked in order to answer.

It is also genuinely cheap: one nullable number per day, one chart, one rolling-average calculation. S–M complexity. Not recommending it unilaterally because it is a scope addition — surfacing it so it is accepted or rejected deliberately rather than by omission. If rejected, the weekly reflection note is where body-composition observations go.

---

## Fast Daily Logging UX — Concrete Patterns

This is the product's core daily interaction. Target: **a complete day's log in under 10 seconds, one thumb, without reading anything.**

### 1. Default to today, always
Root route resolves to the current Monday-start week with today pre-selected. No date picker to dismiss. When the user navigates away from today, surface a floating "Today" pill to jump back — a standard and well-attested pattern in day-strip interfaces.

### 2. Seven fixed day pills, not a scrollable strip
Weeks start Monday and the app is week-scoped, so the entire date space for a screen is seven items. At 390px that is ~48px per pill with gaps — comfortably above the 44px tap-target floor. No horizontal scroll, no snap points, no month paging. Prev/next week as chevrons flanking the strip. Each pill carries weekday initial, date number, and up to three small state dots (workout / cardio / sleep logged).

This is also the consistency view. Do not build a second one.

### 3. The right answer is usually last time's answer
This is the single insight Hevy and Strong both monetize. In Hevy, tapping the previous value instantly fills the current set; users describe logging as fast specifically because "you almost always repeat or slightly beat last session, so the prefill is right most of the time and a two-tap correction when it is not."

Apply it everywhere in MacroWeek:
- **Workout label** → chips of the user's own recent labels, sorted recency-then-frequency, rendered as a wrapping grid of large pills. One tap = logged.
- **Day type** → derived from the selected label's persisted mapping. Zero taps in the common case.
- **Sleep hours** → prefill with last night's value.
- **Cardio calories** → prefill with the last value logged for that same modality label.
- **Week targets** → prefill with last week's.

### 4. Steppers for bounded scalars; never `type="number"`
Sleep hours has a real range of roughly 4.0–10.0. A `−` / `+` stepper at 0.25h increments is one thumb, impossible to enter invalidly, and does not summon a keyboard that occupies half the screen. Steppers are the documented-correct control for bounded numeric ranges, where keyboards are correct for arbitrary values.

Make the value itself a large tappable number that opens a text input as an escape hatch for a big jump.

For genuinely arbitrary numbers (cardio kcal read off a machine): use `<input type="text" inputmode="numeric">`, **not** `<input type="number">`. `type="number"` has documented mobile problems — inconsistent keypad across platforms, scroll-wheel value mutation, and silent clearing of values the browser considers invalid. `inputmode` reliably summons the digit pad while keeping plain text semantics; correct keyboard types are reported to cut input time roughly 30% and typing errors roughly 50%.

### 5. Bottom sheets, not centred modals
Roughly half of users operate a phone one-handed and about 75% of interactions are thumb-driven; comfortable reach is the bottom ~35% of the screen. Centred modals put the close affordance in the hardest-to-reach corner. Bottom sheets land controls exactly where the thumb already is, with reported large reductions in mis-taps versus top-right modal dismiss.

shadcn/ui ships a `Drawer` component with a documented responsive pattern: **`Dialog` on desktop, `Drawer` on mobile, same content.** That maps exactly onto "log on phone, review on laptop" with one implementation. (Current shadcn `Drawer` is built on Base UI rather than Vaul, with a `swipeDirection` prop; verified against the component docs.)

Reserve sheets for genuinely multi-field things — a cardio session (label + kcal + optional duration). Do not put a single scalar behind a sheet.

### 6. Inline edit single values; never a sheet for one number
Sleep hours (stepper) and day type (two-state segmented control) belong **on the day row in the week view**. Opening a sheet to change one number is three interactions of overhead for one interaction of work.

### 7. No save button where a log cannot be invalid
Chip taps, steppers, and segmented controls commit immediately with optimistic UI and a subtle saved indicator. Free text saves on blur and on sheet dismiss. A Save button on a form that cannot fail validation is a tax paid on every single log.

### 8. Undo toast, not confirm dialog
Deleting a cardio session is low-impact and relatively frequent — the documented condition for undo over confirm. Remove the row optimistically, show "Session deleted — Undo" for a few seconds, defer or reverse the write. A confirm dialog charges two taps every time to prevent a rare mistake, and native-modal behaviour on mobile is inconsistent.

Scale friction to consequence: deleting a whole *week* is severe and rare → that one gets a confirm.

### 9. Primary actions bottom-anchored, 44–48px minimum
Gym conditions compound: one hand, sweat on the screen, poor light, possibly a glove. Nothing interactive in the top third on mobile. Generous spacing between adjacent targets so a mis-tap costs nothing.

### 10. Survive bad signal
Gym basements have no signal; offline-first PWA gym apps are a well-populated genre for exactly this reason. Minimum viable for v1: optimistic UI, a visible "not saved" state on the affected row, and retry — so a failed write is obvious rather than silent. A pending-write queue in IndexedDB flushed on reconnect is a reasonable v1.x addition and is tractable here because single-user means last-write-wins is a correct conflict policy rather than a compromise.

---

## What a Genuinely Useful Weekly Review Contains

Synthesized from TrainingPeaks' weekly snapshot, Whoop's Weekly Performance Assessment, MacroFactor's weekly target review, and the consistent shape of coach check-in templates.

**Earns its place in MacroWeek's week view:**

1. **Targets restated by day type** — training-day and rest-day macros side by side, as plain reference numbers. No bars.
2. **Seven-day inventory** — one row per day: day type, workout label, cardio kcal (and duration), sleep hours. Scannable in one screen. This *is* the Core Value.
3. **Training days vs. rest days, counted** — the one real planned-vs-actual story available. Add a `planned_training_days` field on the week and it becomes "4 of 5" — a genuine adherence number, S complexity, disproportionate payoff.
4. **Average sleep for the week, with delta vs. last week** — the single most-cited recovery metric in every source, and the one where a weekly average beats the daily number outright.
5. **Total cardio kcal (and minutes), broken down by label** — volume plus modality mix in one figure. Answers "am I only doing one thing."
6. **Days logged, N of 7** — data-completeness, so the averages above can be trusted. The non-punishing form of a streak.
7. **This week's reflection + hydration note, with last week's visible beside it.**

**Explicitly not in the week view:** any score, any percentage against a macro target, any calories-in-vs-out framing (there is no "in"), any pie chart of the target split.

---

## Trend Charts: Which Earn Their Place

Evidence across sources converges hard: four to five core metrics cover almost all actionable information; daily movement is overwhelmingly noise; rolling averages, week-over-week comparison, and deviation from one's own baseline are what reveal signal.

**Build (4 charts, no more):**

| Chart | Form | Why it earns its place |
|---|---|---|
| Weekly average sleep | Bar per week + 4-week rolling average overlay | The one metric where weekly aggregation genuinely beats the daily number |
| Weekly cardio volume | Stacked bar by label (kcal, toggle to minutes) | Volume and modality mix in a single read; stacking by label is free |
| Training days per week | Small bar, with planned level line if set | The adherence metric; the only true planned-vs-actual |
| Days logged per week | Small bar or 7-dot-per-week grid | Data trust, and the honest alternative to a streak counter |

**Do not build (vanity metrics):**

- **Daily sleep line across months** — maximal noise; the weekly average chart exists to replace exactly this.
- **Macro target pie chart** — the targets are user-set constants. A pie conveys nothing four numbers do not.
- **All-time totals** (lifetime kcal burned, total workouts) — monotonically increasing counters are the textbook definition of a vanity metric.
- **Streak counter** — see anti-features.
- **Any composite score** — see anti-features.
- **Hydration trend line** — a single self-reported weekly adjective rendered as a time series is data cosplay. If a plottable hydration series is wanted, add the 1–5 weekly rating first and only then chart it.

---

## Manual Sleep Granularity: The Call

Sleep-diary tooling collects bedtime and wake time and computes duration, and **sleep consistency — the regularity of bed and wake times — is widely described as the highest-value sleep metric**, more so than duration. Whoop's weekly assessment leads on consistency for this reason.

**Recommendation: hours only in v1, at 0.25h granularity, entered via stepper.**

Rationale: two time pickers per night is strictly more friction than one stepper, and the stated need is "how did I sleep this week," which duration answers. The sources that advocate full four-timestamp diaries are describing clinical insomnia protocols, not lifter self-monitoring. The repeated practical finding is that a 30-second log done consistently beats a richer log abandoned in three weeks.

**The real cost, stated honestly:** hours-only means bedtime drift and sleep consistency — the most actionable sleep metric in the literature — are permanently uncomputable from this data. If the user finds themselves wanting that, bed/wake times are a v1.x schema addition (two nullable `time` columns, duration computed when both present, falling back to the manual hours figure). Designing the column as nullable-and-additive now costs nothing.

**Add the 1–5 quality tap row.** Duration without quality makes the sleep chart hard to interpret, and five tap targets is the cheapest signal in the whole app. This is a schema decision, so make it before the sleep table ships.

---

## Hydration as End-of-Week Notes: Is That Unusual?

**Yes, relative to the category — and correct anyway.** Every hydration app does daily glass counting. But water-tracking apps have documented high abandonment with per-glass logging cited as the cause, and multiple sources explicitly frame tracking as a temporary 30-day calibration scaffold rather than a permanent habit.

**What breaks by not tracking daily:** two things, both acceptable.
1. No daily series → hydration can never appear on a chart or be correlated with sleep, training, or anything else.
2. No within-week nudge → the app cannot tell you on Wednesday that you are behind.

**What must follow from the choice:** label hydration as a qualitative note in the UI ("How did hydration go this week?"), not as a metric. Do not put it on the trends view. If a plottable series is ever wanted, the compromise is a **weekly 1–5 hydration rating** next to the note — one tap at reflection time, and it yields a real series without any daily logging. That is the right upgrade path, S complexity.

---

## First-Run and Empty States

Single-user with no public signup removes the onboarding flow, the empty-account tour, and the account-deletion path — but week one still has no targets, no logs, and no history.

**The only true blocker is targets.** Everything else can be empty forever and the app still functions. So first run is exactly one primary action: **"Set this week's targets."** Not a tour, not a checklist, not five cards.

**Patterns to apply:**
- **Ghosted real UI, not illustrations.** Render all seven day rows empty with em-dashes and the targets card in a dimmed state, rather than a generic "nothing here yet" graphic. Research on first-run states favours a faded version of the real thing over placeholder art, because it teaches the layout before data arrives.
- **Reserve chart height.** Keep the empty chart container the same height as the filled one so the page does not jump on first data.
- **Do not show a skeleton forever.** An account with legitimately no data is not loading. Distinguish the two.
- **Degrade trends by data volume, explicitly:** 0–1 weeks → no chart, a plain statement that trends appear after two weeks; 2–3 weeks → chart with no rolling-average overlay; 4+ weeks → full.
- **Week 2 onward should not feel like week 1.** Carry-forward targets is the feature that makes this true, and it is the highest-leverage small item in this document.
- **No seeded demo rows.** See anti-features.

---

## Feature Dependencies

```
[Week record: week_start + targets]           <- root entity
    ├──required by──> [Day log: label, note, day_type]
    │                      ├──required by──> [Day type default]
    │                      │                     └──requires──> [Label history / label→type map]
    │                      └──required by──> [Recent-label chips]
    │                                              └──requires──> [Label history]
    ├──required by──> [Sleep entry]  (+optional quality rating)
    ├──required by──> [Cardio sessions]  (+optional duration)
    ├──required by──> [Weekly reflection + hydration notes]
    │                      └──enhanced by──> [Last week's reflection shown alongside]
    │                                              └──requires──> [>= 2 weeks]
    ├──required by──> [Week view]  <- CORE VALUE
    │                      └──enhanced by──> [Week strip w/ logged-state dots]
    └──required by──> [Carry-forward targets]
                           └──requires──> [>= 1 prior week]

[Trends view] ──requires──> [>= 2 week records]
    └──[rolling average overlay] ──requires──> [>= 4 week records]

[Week-over-week deltas] ──requires──> [>= 2 week records]

[Auth] ──required by──> [everything] (RLS depends on auth.uid())

[Optimistic UI + unsaved state] ──enhances──> [all logging]
    └──extended by──> [IndexedDB pending-write queue]  (v1.x)

[Theme system] ──must precede──> [all screen work]

[Planned training days] ──enhances──> [Week view adherence count]
[Recent-value prefill]  ──enhances──> [Sleep entry, Cardio sessions]
[Export] ──requires──> [all data models settled]

[Streak counter] ──conflicts──> [Weekly reflection]
[Macro progress bars] ──conflicts──> [No-intake-logging scope boundary]
```

### Dependency Notes

- **Recent-label chips require label history:** the chips are generated from the user's own prior entries. In week one there are no chips — the first log must fall back to free text gracefully, and the chip grid should appear from log two onward rather than rendering an empty container.
- **Day-type default requires a persisted label→type mapping:** deriving from the label string at read time is fragile. Store the mapping when a label is first classified so the default is right thereafter, with the explicit `day_type` column (already decided) as the override.
- **Theme system must precede screen work:** retrofitting genuine dark mode across built screens is strictly more expensive than building against tokens from the start, and dark mode here is a functional gym requirement rather than a preference.
- **Trends depend on time, not just code:** a trends phase built in week one cannot be meaningfully verified. Either build the empty/degraded states as the deliverable, or sequence trends after a few weeks of real use.
- **Sleep quality and cardio duration are schema decisions, not UI decisions:** both are trivial to add before the tables ship and annoying afterwards. Decide at schema design time.
- **Streak counters conflict with the reflection loop:** a counter the user is motivated to protect corrupts the honesty of the weekly note it sits next to.

---

## MVP Definition

### Launch With (v1)

- [ ] **Auth gate** (Google OAuth + magic link) — prerequisite for RLS and for phone↔laptop sync
- [ ] **Theme system, light + dark, OS-aware** — must precede screens; functional requirement in a dim gym
- [ ] **Week record with training/rest macro targets** — root entity; the app has no meaning without it
- [ ] **Day log: workout label + optional note + day_type** — the core daily interaction
- [ ] **Recent-label chips** — without this, logging is slow and the app gets abandoned; it is not a polish item
- [ ] **Sleep hours via stepper, inline on the day row** — one of three daily inputs
- [ ] **Cardio sessions: label + kcal (+ optional duration), multiple per day, deletable with undo**
- [ ] **Week view: targets + seven-day inventory** — the stated Core Value; must work if nothing else does
- [ ] **Week strip navigation with logged-state dots** — the navigator and the consistency view in one
- [ ] **Weekly reflection + hydration notes** — stated requirement
- [ ] **Carry-forward targets as the new-week default** — S complexity, defines the week-2 experience
- [ ] **PWA install + shell cache** — the home-screen icon is the real entry point
- [ ] **Optimistic UI with a visible unsaved state** — a silently lost log destroys trust in one incident
- [ ] **Honest empty states** (ghosted real UI, reserved chart heights)

### Add After Validation (v1.x)

- [ ] **Trends view: the four charts** — trigger: 3–4 weeks of real data exist to verify against
- [ ] **Week-over-week deltas in the week view** — trigger: second week exists
- [ ] **Last week's reflection shown alongside this week's** — trigger: second week exists
- [ ] **Sleep quality 1–5 rating** — trigger: schema design, i.e. decide now even if the UI ships later
- [ ] **Planned training days per week** — trigger: first week where the training-day count feels like it needs a denominator
- [ ] **Weekly 1–5 hydration rating** — trigger: wanting hydration on a chart
- [ ] **Screen wake lock on the logging screen** — trigger: first time the screen locks mid-log
- [ ] **IndexedDB pending-write queue** — trigger: first lost or stalled log in the gym
- [ ] **CSV / JSON export** — trigger: data models settled; also a portfolio-credible detail
- [ ] **Read-only demo route for portfolio viewers** — trigger: showing the project to someone; must not write rows to the real tables

### Future Consideration (v2+)

- [ ] **Bodyweight + smoothed trend line** — defer pending an explicit scope decision; it is the one real gap vs. category baseline and the only candidate for an outcome variable
- [ ] **Bed / wake times** — defer; unlocks sleep consistency (the highest-value sleep metric) at the cost of two time pickers per night. Keep the columns nullable-additive so this stays cheap
- [ ] **Structured sets / reps / load** — defer; a separate product. Schema already designed to permit it additively
- [ ] **Wearable or third-party sync** — defer; HealthKit has no web API, and OAuth integrations are an outsized surface for one user. Revisit only if manual sleep/cardio entry proves to be the thing that actually gets skipped
- [ ] **Multi-user / public signup** — defer; additive later, and closing it down would not be

---

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---|---|---|---|
| Week view (targets + 7-day inventory) | HIGH | MEDIUM | P1 |
| Week record + training/rest targets | HIGH | MEDIUM | P1 |
| Day log (label + note + day_type) | HIGH | MEDIUM | P1 |
| Recent-label chips | HIGH | MEDIUM | P1 |
| Auth gate + RLS | HIGH | MEDIUM | P1 |
| Theme system (light/dark, OS-aware) | HIGH | LOW | P1 |
| Sleep hours stepper (inline) | HIGH | LOW | P1 |
| Cardio sessions (multi per day) | HIGH | LOW | P1 |
| Week strip + logged-state dots | HIGH | MEDIUM | P1 |
| Weekly reflection + hydration notes | HIGH | LOW | P1 |
| Carry-forward targets | HIGH | LOW | P1 |
| PWA install + shell cache | HIGH | LOW | P1 |
| Optimistic UI + unsaved state | HIGH | MEDIUM | P1 |
| Undo toast for cardio delete | MEDIUM | LOW | P1 |
| Honest empty states | MEDIUM | LOW | P1 |
| Optional cardio duration | HIGH | LOW | P1 (schema now) |
| Sleep quality 1–5 | MEDIUM | LOW | P1 (schema now), P2 (UI) |
| Trends: 4 charts | MEDIUM | MEDIUM | P2 |
| Week-over-week deltas | MEDIUM | LOW | P2 |
| Last week's reflection alongside | MEDIUM | LOW | P2 |
| Planned training days | MEDIUM | LOW | P2 |
| Screen wake lock | MEDIUM | LOW | P2 |
| CSV / JSON export | MEDIUM | LOW | P2 |
| Weekly hydration 1–5 rating | LOW | LOW | P2 |
| IndexedDB write queue | MEDIUM | MEDIUM | P2 |
| Read-only demo route | LOW | MEDIUM | P3 |
| Bodyweight + trend | HIGH* | MEDIUM | P3 (*scope decision required) |
| Bed / wake times | MEDIUM | MEDIUM | P3 |

**Priority key:** P1 = must have for launch · P2 = should have, add when possible · P3 = future consideration

---

## Competitor Feature Analysis

| Feature | Hevy / Strong | MacroFactor | Whoop / Athlytic | TrainingPeaks | Notion templates | MacroWeek's approach |
|---|---|---|---|---|---|---|
| Fast daily log | Tap-to-copy previous set values; Strong optimizes purely for speed | Food search + recents; still the slowest loop in the category | Fully automatic (device) | Auto from device upload | Slow — database row creation on mobile is painful | Recent-label chips + steppers + prefill. One tap for the common case |
| Weekly review | Per-workout history, not a week frame | Weekly target recalculation from intake + weight trend | Weekly Performance Assessment: strain/recovery balance, sleep performance, sleep consistency, training state | Weekly Snapshot: planned vs. completed duration, distance, TSS | A filtered last-7-days view, manually maintained | Targets reference + 7-day inventory + training-day count + avg sleep + cardio volume + reflection |
| Targets | Routine templates | Algorithmic, recalculated weekly | None (descriptive, not prescriptive) | Planned workouts with TSS | Manual cells | User-set per day type (training/rest), carried forward |
| Sleep | None | None | Automatic, with staging and consistency | Imported | Manual column | Manual hours, 0.25h stepper, optional 1–5 quality |
| Cardio | Duration-based exercise entries | N/A | Automatic strain | Full power/HR/pace modelling | Manual column | Label + kcal + optional duration; multiple per day |
| Hydration | None | None | None | None | Daily checkbox row | Weekly note (+ optional 1–5 rating) |
| Trends | Per-exercise progression charts | Weight trend, expenditure, goal progress waterfall | Trend Views across metrics | CTL / ATL / TSB fitness-fatigue curves | Whatever rollups you hand-build | Four charts: avg sleep, cardio volume, training days, days logged |
| Streaks | Minimal | Habit-consistency grid (descriptive, not a streak) | None | None | Manual | None — logged-state dots and an N-of-7 count instead |
| Export | Strong: CSV (cited as a key differentiator) | Yes | Yes | Yes | Native | CSV / JSON, v1.x |

**Pattern worth stealing explicitly:** Hevy's previous-value prefill, generalized from sets to *everything*. **Pattern worth stealing structurally:** TrainingPeaks' planned-vs-completed weekly frame, applied to training days rather than macros. **Pattern worth refusing:** daily per-item logging of anything (food, water) — it is where this category loses its users.

---

## Sources

**Competitor products and features**
- MacroFactor dashboard documentation (vendor help docs — HIGH for feature inventory): https://help.macrofactorapp.com/en/articles/22-get-to-know-your-dashboard
- Hevy previous-values feature page (vendor — HIGH): https://www.hevyapp.com/features/track-exercises/
- Whoop Weekly Performance Assessment (vendor — HIGH): https://www.whoop.com/thelocker/new-weekly-performance-assessment/
- Whoop Trend Views (vendor — HIGH): https://support.whoop.com/s/article/Viewing-Trends
- TrainingPeaks mobile Home / Weekly Snapshot (vendor — HIGH): https://www.trainingpeaks.com/learn/articles/trainingpeaks-mobile-home-view/
- TrainingPeaks athlete guide, weekly summary metrics (vendor — HIGH): https://help.trainingpeaks.com/hc/en-us/articles/231472468-TrainingPeaks-Athlete-User-Guide
- Strong vs. Hevy logging-speed comparisons (review aggregation — MEDIUM, commercially motivated but consistent across independent reviewers): https://repreturn.com/strong-app-vs-hevy/ · https://gymgod.app/blog/strong-vs-hevy · https://gainframe.app/blog/hevy-vs-strong/
- Notion workout template column conventions (MEDIUM): https://www.notion.com/templates/workout-planner-joris-baker · https://www.grizzlytemplates.com/blog/notion-workout-templates

**Mobile logging UX**
- shadcn/ui Drawer component, responsive Dialog-on-desktop / Drawer-on-mobile pattern (official docs — HIGH): https://ui.shadcn.com/docs/components/drawer
- `inputmode` and mobile keyboard selection (MEDIUM-HIGH, Smashing Magazine + corroborating sources): https://www.smashingmagazine.com/2018/08/ux-html5-mobile-form-part-2/
- Deep dive on the UX problems of `<input type="number">` (MEDIUM-HIGH, specialist, 2025): https://luhr.co/blog/2025/07/01/a-deep-dive-on-the-ux-of-number-inputs/
- Stepper control design and when to prefer it over a keyboard (MEDIUM): https://www.setproduct.com/blog/stepper-ui-design
- Thumb-zone reachability, Hoober's one-handed-use data (MEDIUM-HIGH, widely corroborated): https://timgraf.com/ux-design/designing-for-the-thumb-zone-a-modern-guide-to-mobile-ux-that-respects-human-anatomy/ · https://thisisglance.com/learning-centre/how-do-i-design-for-one-handed-phone-use
- Bottom sheet vs. modal ergonomics (MEDIUM; specific mis-tap percentages are single-source and should be treated as directional, not precise): https://builtux.com/bottom-sheets-vs-modal-dialogs-mobile-web-ux-2026/
- Undo-toast vs. confirm-dialog, friction-scaled-to-consequence (MEDIUM): https://builtux.com/destructive-action-ux-confirmation-modals-vs-undo-2026/ · https://www.uiuxatlas.com/lessons/interaction-design/error-prevention-undo-and-recovery-design/
- Day-strip navigation patterns, floating "Today" affordance (LOW-MEDIUM, synthesized from open-source implementation threads rather than formal guidance)
- One-tap logging and the ~10-second abandonment threshold (LOW-MEDIUM, habit-tracker product blogs; directionally consistent across sources but not independently validated): https://www.lapsed-app.com/en/blog/minimalist-day-tracker · https://flylog.ai/blog/habit-tracker-apps/

**Weekly review content and metrics**
- Coach weekly check-in templates — consistent on 7-day average weight, sessions hit vs. planned, average sleep, 1–10 biofeedback, week-over-week framing (MEDIUM, marketing artifacts but highly consistent): https://firstrep.fit/templates/weekly-checkin-powerbuilding-coaches · https://smartworkout.app/en/guides/how-to-track-client-progress
- Rolling averages vs. daily noise; 4–5 core metrics; critique of single daily scores (MEDIUM): https://www.athletedata.health/guides/fitness-data-overwhelm · https://certainlysit.com/posts/why-your-fitness-trackers-readiness-score-lies-to-you
- Cardio logging minimum fields — modality + duration + one output/effort number (MEDIUM): https://logfast.app/resources/distance-duration-effort-cardio-log · https://www.gymnoteplus.com/blog/how-to-log-cardio

**Sleep, hydration, streaks, empty states**
- Manual sleep diary granularity; sleep consistency as the highest-value metric; the "30-second log done consistently beats an abandoned wearable" finding (MEDIUM): https://sleepgrids.com/blog/how-to-track-sleep-without-wearable/ · https://getrest.app/blog/sleep-diary-why-logging-beats-guessing
- Water-tracking abandonment and glass-counting friction (MEDIUM): https://www.easyhabits.io/blog/water-intake-tracking · https://mammothmug.com/blogs/hydration/how-to-track-water-intake
- Harms of streaks; guilt from missed-day notifications; peer-reviewed work on gamification ethics in fitness tracking (MEDIUM-HIGH — the NCBI reference is peer-reviewed; the 493-user six-month figure appears in a secondary source and was not verified at primary): https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8583052/ · https://www.wanture.com/health/fitness-app-guilt-tracking-compulsion-health-risk/ · https://blog.vividiary.live/inside/missed-days-as-data-not-failure-ux
- Empty-state patterns: first-run classification, ghosted real UI over illustrations, reserved chart heights, empty ≠ loading (MEDIUM-HIGH, Carbon Design System is authoritative): https://carbondesignsystem.com/patterns/empty-states-pattern/ · https://dev.to/penciltale/dashboard-empty-states-what-to-show-before-the-data-arrives-3g6l
- Offline-first gym PWA precedent — service-worker shell cache for no-signal gyms (MEDIUM, multiple independent open-source implementations)

**Confidence caveats**
- Several cited percentage improvements (30% input-time reduction, 42% mis-tap reduction, 42% activation lift from sample data) come from single secondary sources without traceable primary studies. They are directionally useful and consistent with the broader literature, but should not be quoted as fact.
- No primary user research was conducted. The single user here is the developer; their own preference overrides anything in this document where the two conflict.
- Apple HealthKit's lack of a web-accessible API is stated with HIGH confidence as a platform fact; the specific effort estimates for Whoop/Garmin/Strava OAuth are LOW confidence estimates, not measured.

---
*Feature research for: single-user weekly fitness planner (MacroWeek)*
*Researched: 2026-12-29*
