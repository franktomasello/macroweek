---
phase: 02-foundations-and-gates
reviewed: 2027-01-01T18:20:00Z
depth: standard
files_reviewed: 55
files_reviewed_list:
  - .github/workflows/ci.yml
  - .nvmrc
  - CLAUDE.md
  - components.json
  - e2e/pages.spec.ts
  - e2e/theme.spec.ts
  - e2e/touch.spec.ts
  - eslint.config.mjs
  - package.json
  - playwright.config.ts
  - scripts/check-gates.mjs
  - scripts/check-gates.test.ts
  - src/app/dev/components/page.tsx
  - src/app/dev/components/showcase.tsx
  - src/app/globals.css
  - src/app/layout.tsx
  - src/app/page.tsx
  - src/components/theme-provider.tsx
  - src/components/ui/alert.tsx
  - src/components/ui/badge.tsx
  - src/components/ui/button-group.tsx
  - src/components/ui/button.tsx
  - src/components/ui/calendar.tsx
  - src/components/ui/card.tsx
  - src/components/ui/dialog.tsx
  - src/components/ui/drawer.tsx
  - src/components/ui/dropdown-menu.tsx
  - src/components/ui/empty.tsx
  - src/components/ui/field.tsx
  - src/components/ui/input-group.tsx
  - src/components/ui/input.tsx
  - src/components/ui/label.tsx
  - src/components/ui/popover.tsx
  - src/components/ui/radio-group.tsx
  - src/components/ui/select.tsx
  - src/components/ui/separator.tsx
  - src/components/ui/sheet.tsx
  - src/components/ui/skeleton.tsx
  - src/components/ui/sonner.tsx
  - src/components/ui/spinner.tsx
  - src/components/ui/switch.tsx
  - src/components/ui/tabs.tsx
  - src/components/ui/textarea.tsx
  - src/components/ui/toggle-group.tsx
  - src/components/ui/toggle.tsx
  - src/lib/domain/week.test.ts
  - src/lib/domain/week.ts
  - src/lib/domain/week.types.test-d.ts
  - src/lib/utils.ts
  - supabase/.gitignore
  - supabase/README.md
  - supabase/config.jsonc
  - supabase/tests/database/keep_alive.test.sql
  - supabase/tests/database/rls_harness.test.sql
  - vitest.config.ts
findings:
  critical: 1
  warning: 12
  info: 5
  total: 18
status: issues_found
---

# Phase 2: Code Review Report

**Reviewed:** 2027-01-01
**Depth:** standard
**Files Reviewed:** 55
**Status:** issues_found

## Summary

The code as committed behaves correctly on the screens that exist. The problems are in what the
gates and tests would let through later. The most serious one: a non-TypeScript file in `src/` can
statically import the RLS-bypassing admin client and pass both lint and the gate script.

How findings were confirmed:

- **Gates and lint:** gate functions and the ESLint API run on small inputs from a scratchpad script.
- **Components:** the real components rendered to HTML and measured against the built CSS, in a
  scratchpad copy of the build served on port 3917 (stopped afterwards).
- **Not run:** anything needing a database. Findings about SQL rest on reading and Postgres rules.

Clean: `ci.yml` permissions and fork/dependency exposure (push and dispatch only, read-only token,
no secrets, pinned actions); `week.ts` date arithmetic for valid inputs (only IN-02);
`globals.css` and the theme layer; `e2e/theme.spec.ts` and `e2e/pages.spec.ts`.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: The Supabase boundary does not cover `.js`, `.jsx`, `.mjs` or `.mts` files

**File:** `eslint.config.mjs:35` (also `:43`), `scripts/check-gates.mjs:88-117`
**Confirmed:** yes.
**Issue:** The ESLint layers match only `src/**/*.{ts,tsx}`, and `check-gates.mjs` checks only
dynamic `import()`. Linting `import { a } from "@/lib/supabase/admin"` as `src/lib/x.ts` reports
`no-restricted-imports`; as `x.js`, `x.jsx`, `x.mjs` or `x.mts` it reports nothing. `allowJs` is on
and Next builds these files, so the secret-key client or a Supabase package can be imported
anywhere and CI stays green. This breaks Phase 2 success criterion 5.
**Fix:** Use the same extensions in all three layers, and add a `.js` and a `.mts` fixture to
`check-gates.test.ts`:
```js
files: ["src/**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}"],
// ...
files: [
  "src/lib/db/**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}",
  "src/lib/supabase/**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}",
],
```

## Warnings

### WR-01: The UTC-day gate misses the other ways of cutting the string

**File:** `scripts/check-gates.mjs:81-85`
**Confirmed:** yes.
**Issue:** These all return no violation:
`new Date().toISOString().substring(0,10)`, `.substr(0,10)`, `.replace(/T.*/, '')` and
`new Date().toJSON().slice(0,10)`. Each gives tomorrow's date in a US evening. The criterion names
only `slice` and `split`, but `substring` is just as likely to be written.
**Fix:** Match `/^(slice|split|substring|substr|replace|match)$/` on the method and
`/^(toISOString|toJSON)$/` on the inner call. Add a fixture for each.

### WR-02: The likeliest Sunday-week mistake passes every gate

**File:** `scripts/check-gates.mjs:23-26`, `package.json:24`
**Confirmed:** yes.
**Issue:** `import { startOfWeek } from "date-fns"; startOfWeek(new Date())` passes the gate and
lint. The gate catches only someone who passes `weekStartsOn`, while the bug CLAUDE.md describes is
the Sunday default when nothing is passed. `date-fns` is a direct dependency, so the import
resolves. A `DayPicker` imported straight from `react-day-picker` also starts on Sunday and is not
reported.
**Fix:** Add `no-restricted-imports` patterns for `^date-fns` everywhere in `src/`, and for
`^react-day-picker` outside `src/components/ui/calendar.tsx`. Flat config replaces rule options, so
add them to each layer's pattern list. No file in `src/` imports `date-fns` today.

### WR-03: The CI-shape gate accepts workflows where a failure ends green

**File:** `scripts/check-gates.mjs:182-218`
**Confirmed:** yes, by editing the text of `ci.yml` in memory.
**Issue:** `checkGateNeeds` reports nothing when (a) `db:` gains `continue-on-error: true`, so its
failure reaches `gate` as `success`; (b) `if: ${{ always() }}` is removed from `gate`, so it is
skipped after a failure, which a required check can treat as a pass; (c) the gate step becomes
`run: true`. The current `ci.yml` is correct. Nothing keeps it that way.
**Fix:** Reject any `continue-on-error` line in the jobs block. Require the exact lines
`    if: ${{ always() }}` and the `run: test "${{ contains(needs.*.result, ...) }}" = "false"` step
inside the `gate` job, with a bad fixture for each.

### WR-04: "cannot insert" passes even if the insert grant comes back

**File:** `supabase/tests/database/keep_alive.test.sql:18,22`
**Confirmed:** no (no database here).
**Issue:** With RLS on and no policy, an insert by a role that holds the INSERT grant fails with
"new row violates row-level security policy", which is also SQLSTATE `42501`. So
`grant insert on public.keep_alive to anon` leaves all nine assertions green. No assertion covers
update or delete for `anon` or `authenticated`. The select tests are sound.
**Fix:** Assert the grants directly and raise `plan(n)`:
```sql
select table_privs_are('public', 'keep_alive', 'anon', array[]::text[]);
select table_privs_are('public', 'keep_alive', 'authenticated', array[]::text[]);
```

### WR-05: No test fails when a new table lacks RLS, and the template skips two deny cases

**File:** `supabase/tests/database/rls_harness.test.sql:1-38`
**Confirmed:** no (by reading).
**Issue:** The harness tests only its own fixture table. A Phase 4 migration that creates a table,
grants it to `authenticated` and forgets `enable row level security` passes CI unless someone also
remembers to write a test for it. The block to be copied also has no delete assertion (although it
grants delete) and no `anon` assertion, so a separate `for delete using (true)` policy in a copy
goes unseen.
**Fix:** Add a schema-wide check, plus a delete-by-other-user assertion and an anon assertion:
```sql
select is_empty(
  $$select relname from pg_class
    where relnamespace = 'public'::regnamespace
      and relkind in ('r','p') and not relrowsecurity$$,
  'every public table has row-level security');
```

### WR-06: The committed Supabase config allows signup and email/password

**File:** `supabase/config.jsonc:209`, `:215`, `:256`
**Confirmed:** by reading.
**Issue:** `enable_signup: true`, the email provider enabled and a 6-character minimum are the
opposite of the CLAUDE.md rules. It does not affect the SQL tests, but `supabase config push` from
this repo would apply these settings to the live project and reopen public signup.
**Fix:** Set `auth.enable_signup` and the email signup setting to `false`, and disable the email
provider.

### WR-07: Calendar month and year dropdowns are 20px tall

**File:** `src/components/ui/calendar.tsx:75-82`
**Confirmed:** yes, 43x20 and 53x20 in Chromium and WebKit.
**Issue:** With `captionLayout="dropdown"`, each `select` fills `dropdown_root`, which is only as
tall as its `text-sm` label. The test page renders only the label caption, and `CONTROLS` in
`e2e/touch.spec.ts:3-4` does not include `select`.
**Fix:** Add `h-11 min-w-11` to `dropdown_root`, add `select` to `CONTROLS`, and render a dropdown
calendar on the test page. Alternatively remove the dropdown layout, as was done with small sizes.

### WR-08: Toast buttons fall back to 24px

**File:** `src/components/ui/sonner.tsx:39-51`
**Confirmed:** cancel button height 24px (button element added to a live toast). The override case
is by reading.
**Issue:** Only `actionButton` is restyled, so `toast(..., { cancel })` gives a 24px button. Also
`{...props}` comes after `toastOptions`, so `<Toaster toastOptions={{ duration: 8000 }} />` replaces
every class, including the 44px action button. A longer duration is already noted for Phase 6.
**Fix:** Add a `cancelButton` class with `h-11!`, and merge instead of replacing:
`toastOptions={{ ...props.toastOptions, classNames: { ...ours, ...props.toastOptions?.classNames } }}`
placed after the spread.

### WR-09: Input in a group with a top or bottom addon is 37px tall

**File:** `src/components/ui/input-group.tsx:125`
**Confirmed:** yes, both `block-start` and `block-end`, both browsers.
**Issue:** The group turns into an auto-height column, where `h-full` resolves to content height.
**Fix:** Give the input a floor, for example `min-h-11`, in `InputGroupInput`, and add a block
addon case to the test page.

### WR-10: A button with a very short label is narrower than 44px

**File:** `src/components/ui/button.tsx:24`
**Confirmed:** yes, `ButtonGroup` buttons "1" and "2" measure 41px and 43px wide.
**Issue:** The default size has no minimum width, unlike `Toggle` and `TabsTrigger`. Day numbers or
effort ratings would hit this.
**Fix:** `default: "h-11 min-w-11 gap-1.5 px-4"`.

### WR-11: Tall dialogs and sheets cannot be scrolled

**File:** `src/components/ui/dialog.tsx:56`, `src/components/ui/sheet.tsx:56`
**Confirmed:** yes, by adding 900px of content at 390x844. The dialog spans -192px to 1036px with
`overflow: visible`; the sheet's Save button sits at 1169px. Both are unreachable.
**Issue:** Neither popup has a height limit or scrolling. A targets form for training and rest days,
or any form with the keyboard open, will reach this. The "fits the screen" tests check only width.
**Fix:** Dialog: add `max-h-[calc(100dvh-2rem)] overflow-y-auto`. Sheet: add
`max-h-dvh overflow-y-auto`.

### WR-12: One disabled button dims the whole input group

**File:** `src/components/ui/input-group.tsx:17`
**Confirmed:** yes, group opacity 0.5 with an enabled input and a disabled "Clear".
**Issue:** `has-disabled` matches any disabled descendant. Disabling "Clear" while the field is
empty makes a working field look disabled, and fades text with opacity, which the UI spec forbids.
**Fix:** Scope it to the control:
`has-[[data-slot=input-group-control]:disabled]:opacity-50` (and the same for the background).

## Info

### IN-01: The admin import pattern both over- and under-matches

**File:** `scripts/check-gates.mjs:91`, `eslint.config.mjs:45`
**Issue:** Confirmed: `import("./admin")` in `src/lib/db/x.ts` is reported even when it is the db
layer's own `admin.ts`, and `import("../admin")` from `src/lib/supabase/a/b.ts` is not.
**Fix:** Resolve relative specifiers against the file's path before matching, or keep
`src/lib/supabase` flat and say so.

### IN-02: Two edge inputs in the week module

**File:** `src/lib/domain/week.ts:28,50`
**Issue:** Confirmed: `isIsoDate("0000-01-01")` is `true`, although Postgres rejects year 0000.
`addDays("2027-01-04", -0.5)` returns `2027-01-03`.
**Fix:** Reject year `0000`, and throw when `!Number.isInteger(n)`.

### IN-03: Lint warnings do not fail CI

**File:** `package.json:12`
**Issue:** `eslint .` exits 0 on warnings, and several Next rules are warnings.
**Fix:** `eslint . --max-warnings 0`.

### IN-04: Clicking an addon does not focus a textarea

**File:** `src/components/ui/input-group.tsx:61`
**Issue:** Only `input` is looked up.
**Fix:** `querySelector("input, textarea")`.

### IN-05: Submenus can be narrower than the 192px contract

**File:** `src/components/ui/dropdown-menu.tsx:137`
**Issue:** `min-w-[96px]` overrides `min-w-48`.
**Fix:** Drop `min-w-[96px]`.

---

_Reviewed: 2027-01-01_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

---

## Resolution

All 18 findings are fixed. The code is on `main` at `272a9ce`, and the live address served that
commit when checked.

| Finding | Outcome | Commit |
|---|---|---|
| CR-01 | Fixed. One glob for eight extensions in every ESLint layer; `CODE_FILE` already covered them. | `301f055` |
| WR-01 | Fixed. | `301f055` |
| WR-02 | Fixed, in lint and in the `import()` gate. `calendar.tsx` may import `react-day-picker`, never Supabase. | `301f055` |
| WR-03 | Fixed, slightly stricter than suggested: the gate job's steps must be exactly the one test step, so a step-level `if:` cannot skip it. | `301f055` |
| WR-04 | Fixed. | `280a9a1` |
| WR-05 | Fixed, with a changed approach. A `delete ... returning` by another user is filtered by the select policy, so the suggested assertion would pass with `for delete using (true)`. The existing `update ... returning` had the same blind spot. Both now write without `returning`, then look as the owner. | `280a9a1` |
| WR-06 | Fixed, with a changed approach. `auth.email.enable_signup` is deprecated (the CLI warned in CI), so only `auth.enable_signup` and `auth.email.enabled` are set to `false`. | `280a9a1`, `272a9ce` |
| WR-07 to WR-12 | Fixed. | `64ffecc` |
| IN-01 | Fixed. The data layer may not have its own file called `admin`. | `301f055` |
| IN-02 | Fixed. | `197d240` |
| IN-03 | Fixed, including the `lint` row in CLAUDE.md. | `301f055` |
| IN-04, IN-05 | Fixed. | `64ffecc` |

### Proof that the checks can fail

- **Gates and lint:** 42 new cases failed before the fix. `--max-warnings 0` was shown to exit 1 on a
  warning that exits 0 without it.
- **Week module:** four of the five new cases failed before the fix (the infinite-days case already threw).
- **Components:** the new browser tests failed by name against the old components. Deliberate breaks
  showed that the toast test catches a missing cancel style and a replaced `toastOptions` separately,
  and that a disabled field must still dim its group.
- **SQL:** on a throwaway branch, since deleted.
  [Run 1](https://github.com/franktomasello/macroweek/actions/runs/53181566456): "anon holds no
  privilege on keep_alive", "every public table has row-level security", "other user deletes
  nothing". "anon cannot insert" stayed green with the grant in place, as WR-04 said.
  [Run 2](https://github.com/franktomasello/macroweek/actions/runs/53181963530): also "authenticated
  holds no privilege on keep_alive", "other user updates nothing", "anon cannot read the probe".

### Visible changes to components

- A dialog or sheet taller than the screen scrolls. Its close button scrolls away with the content.
- A toast cancel button is 44px, with no border or fill.
- Calendar month and year dropdowns, one-character buttons and inputs in a group with a line above or
  below are at least 44px.
- A submenu is at least 192px wide. On a 390px screen it opens over its parent menu.
- A disabled button no longer dims its input group.

### Not verified

- Nothing was tried on a real iPhone, including scrolling a tall dialog with the keyboard open.
- `supabase config push` was not run, so the live project's auth settings are as they were.

### Seen while fixing, not changed

- A disabled `InputGroupInput` is faded twice: by the group and by the input itself.

**Added afterwards (2027-01-01):** the note about a disabled `InputGroupInput` fading twice was
measured and true: 25% instead of 50%, in both browsers. The input and textarea in a group no longer
fade themselves. The test "a disabled field in a group fades once" failed before the fix.
