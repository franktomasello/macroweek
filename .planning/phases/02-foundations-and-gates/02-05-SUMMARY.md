---
phase: 02-foundations-and-gates
plan: 05
subsystem: ui
tags: [base-ui, shadcn, tailwind, touch-targets, playwright]

requires:
  - phase: 02-foundations-and-gates
    provides: "Components at library sizes, theme tokens, Playwright and the e2e job (02-04)"
provides:
  - "/dev/components: buttons, tags, cards, text fields and choice controls in each state, noindex and nofollow"
  - "44px controls and 48px primary button and text fields as component defaults; smaller sizes deleted"
  - "e2e/touch.spec.ts: size, font size, error link, card edge, hover and selected-colour checks"
affects: [02-06, 02-07, 02-08, every later form]

tech-stack:
  added: []
  patterns:
    - "Switch and radio: the component root is the 44px target, an inner span (data-slot) is the drawing and takes the focus ring and invalid border"
    - "Selected is bg-foreground with text-background"
    - "Button carries data-variant so tests can find primary buttons"

key-files:
  created:
    - src/app/dev/components/page.tsx
    - src/app/dev/components/showcase.tsx
    - e2e/touch.spec.ts
  modified:
    - src/components/ui/button.tsx
    - src/components/ui/badge.tsx
    - src/components/ui/card.tsx
    - src/components/ui/input.tsx
    - src/components/ui/textarea.tsx
    - src/components/ui/input-group.tsx
    - src/components/ui/select.tsx
    - src/components/ui/toggle.tsx
    - src/components/ui/toggle-group.tsx
    - src/components/ui/tabs.tsx
    - src/components/ui/switch.tsx
    - src/components/ui/radio-group.tsx
    - src/components/ui/field.tsx
    - src/components/ui/dialog.tsx
    - src/components/ui/sheet.tsx
    - e2e/pages.spec.ts
    - CLAUDE.md

key-decisions:
  - "The tabs line variant is removed: its selected state cannot be inverted and would have drawn text in the background colour"

requirements-completed: []

duration: 17min
completed: 2027-01-01
---

# Phase 2 Plan 05: Thumb-sized controls and the test page Summary

**Buttons, text fields and choice controls are now at least 44px (primary button and fields 48px) by default, shown on the unlinked live page `/dev/components` and guarded by browser tests in Chromium and WebKit.**

## Performance

- **Duration:** about 17 min
- **Completed:** 2027-01-01T17:51Z
- **Tasks:** 3 of 3
- **Files:** 20

## Task Commits

1. **Task 1, test page, buttons, tags, cards:** `69049aa` (feat)
2. **Task 2, text fields:** `a6de43a` (feat)
3. **Task 3, choice controls and CLAUDE.md:** `6580565` (feat)

Each task is one commit holding its tests and its implementation, made after the tests had been seen red.

## CI and live page

- [Run 53175840768](https://github.com/franktomasello/macroweek/actions/runs/53175840768) on `6580565`: `static`, `db`, `e2e`, `gate` success.
- The Task 3 verify command exited 0.
- https://macroweek-mu.vercel.app/dev/components loads and carries `<meta name="robots" content="noindex, nofollow"/>`.

## Seen red by name

All locally, in both engines unless said. `git diff --quiet -- src` passed after each restore.

**Before the resize (library components):** "every control is at least 44px by 44px" (32px), "primary buttons are 48px tall", "cards have no border or ring", "primary hover mixes the text colour into the orange", and "text field height" (32px).

**Task 1 breaks:**
- 32px button, 500px element and no robots export: "every control is at least 44px by 44px", "the test page does not scroll sideways at 390px" and "at 360px", "the test page tells search engines noindex", "the test page tells search engines nofollow".
- Primary at 44px: only "primary buttons are 48px tall".
- `size="sm"` on a Button: `npm run typecheck` failed with TS2322.

**Task 2 break** (input `text-sm` and 44px, `aria-describedby` removed): "text field font size", "text field height", "invalid field description".

**Task 3, run 1** (32px controls, `alignItemWithTrigger` true): "select sizes", "toggle sizes", "tabs sizes", "switch size", "radio size", "select list position", and "every control is at least 44px by 44px".

**Task 3, run 2** (`bg-primary` on the selected states): "selected colours light" and "selected colours dark", each naming `toggle`, `toggle group item`, `tab`, `switch track` and `radio circle`. There are no separate `dark:` classes for selected states any more, so one class per control covers both modes.

## What the page looked like at 390px

Full-page screenshots in light and dark (WebKit), section and open-select shots in both engines, and the numbers row at 360px.

- Matches the spec: one column, big numbers with small grey labels, inverted selected states, orange only on the primary button and training tag, red outline for destructive, select list below its trigger, choice card with neutral border and fill.
- Nothing reached outside its card, and no console errors.
- **One fault found and fixed before the push:** the unit "hours" in an input group was semibold, inherited from the addon. It is now weight 400.
- Also checked by script: a textarea grows from 96px to 170px with six lines, in both engines; the keyboard focus ring is on the drawn switch track and radio circle, not the 44px box.

## Deviations from Plan

**1. [Rule 1 - Bug] Units in input groups were semibold**
- `InputGroupText` now sets weight 400. Committed in `6580565`.

**2. [Rule 2 - Missing functionality] Tabs `line` variant removed**
- Its underline style could not follow "selected means inverted"; with the new colours its active text would have been invisible. Nothing used it.

**3. [Rule 2] Field layout for the taller controls** (`field.tsx`, not named by the plan)
- No gap beside a radio, and a radio or switch beside a title and description is pulled up to line up with the title.
- The checked choice card uses `border-foreground` and `bg-muted`, as the spec asks.

**4. [Rule 3] `data-variant` added to `Button`**
- So the 48px and hover tests can find primary buttons. The tests match `[data-slot=button][data-variant=default]`, because toggle-group items carry `data-variant` too.

**5. Test adjustments**
- A closed select list stays in the page, hidden, so the tests wait for hidden and not for removal.
- The first red run of "text field height" failed on a wrong minimum count (8, the page has 6), not on height. The count was fixed and the test run again against the library components, where it failed at 32px.
- The minimum count in the overall size test was raised from 18 to 50 once the fields and choices were on the page.
- "switch size" and "radio size" also check the drawing: 52x32 tracks and 24x24 circles.
- The robots and sideways-scroll tests are in `e2e/pages.spec.ts`.

**Total deviations:** 5, none changing scope.

## Known Stubs

None. The page holds made-up sample values on purpose.

## Not verified

- No real iPhone: zoom on focus, thumb use and the select list on iOS are plan 02-08.
- `textarea` growth relies on `field-sizing`, which older iOS Safari does not have; there it stays at its minimum height and scrolls. Tested only in Playwright's engines.
- Dark mode was compared by eye and by the selected-colour tests; contrast was not re-measured.
- Screenshots were taken before the CLAUDE.md edit and test-count change, which do not change the page.

## Next Phase Readiness

For plan 02-06:
- `calendar.tsx` is untouched. It calls `buttonVariants`, so it now starts from 44px and 16px padding before its own `size-(--cell-size) p-0`.
- Dialog and sheet close buttons are already `size="icon"` (44px); their position and the header padding are not adjusted.
- Outside `button.tsx`, `primary` classes remain in `calendar.tsx`, `empty.tsx` and `field.tsx` (description-link hover); `text-xs` or `text-[0.8rem]` remain in `calendar.tsx` and `dropdown-menu.tsx`.
- Cards have `overflow-hidden`, so the page-level sideways-scroll test cannot see content clipped inside a card.
- `gate` still does not block releases until plan 02-07.

---
*Phase: 02-foundations-and-gates*
*Completed: 2027-01-01*

## Self-Check: PASSED
