---
phase: 02-foundations-and-gates
plan: 06
subsystem: ui
tags: [base-ui, shadcn, sonner, react-day-picker, touch-targets, playwright]

requires:
  - phase: 02-foundations-and-gates
    provides: "/dev/components with buttons, fields and choices at 44/48px, and e2e/touch.spec.ts (02-05)"
provides:
  - "Menu, popover calendar, dialog, sheet, drawer, messages and toasts on /dev/components, thumb-sized and measured"
  - "Monday-first calendar (ISOWeek set inside the component) with 44px days"
  - "Toaster with token colours and a 44px action button, mounted on the test page only"
affects: [02-08, 05, 06, 07, every later screen]

tech-stack:
  added: []
  patterns:
    - "An overlay is measured on its own box, because a fixed element never makes the page scroll"
    - "Sonner overrides need ! utilities: its stylesheet is unlayered"

key-files:
  created: []
  modified:
    - src/components/ui/dropdown-menu.tsx
    - src/components/ui/dialog.tsx
    - src/components/ui/sheet.tsx
    - src/components/ui/drawer.tsx
    - src/components/ui/calendar.tsx
    - src/components/ui/sonner.tsx
    - src/components/ui/alert.tsx
    - src/components/ui/empty.tsx
    - src/components/ui/field.tsx
    - src/components/ui/button.tsx
    - src/app/dev/components/showcase.tsx
    - e2e/touch.spec.ts

key-decisions:
  - "The drawer swipe handle is on by default, so later drawers get it without asking"
  - "The outline button sets its own text colour, so it does not turn red inside an error alert"

requirements-completed: []

duration: 18min
completed: 2027-01-01
---

# Phase 2 Plan 06: Overlays, calendar and messages Summary

**Every control and message state the next phases need is now on the live page `/dev/components` (not the checkbox and radio menu items, which are 44px by class but not measured): the pop-ups and toasts have controls of at least 44px, and the calendar starts on Monday with an inverted selected day.**

## Performance

- **Duration:** about 18 min
- **Completed:** 2027-01-01T18:09Z
- **Tasks:** 3 of 3
- **Files:** 12

## Task Commits

1. **Task 1, menu, dialog, sheet, drawer:** `72f1bd1` (feat)
2. **Task 2, popover calendar:** `e458b02` (feat)
3. **Task 3, messages, toasts, sweep:** `ad0a109` (feat), then `3a7fa75` (fix, found by eye)

## CI and live page

- [Run 53177858928](https://github.com/franktomasello/macroweek/actions/runs/53177858928) on `3a7fa75`: `static`, `db`, `e2e`, `gate` success.
- The Task 3 verify command passed. Vercel served `3a7fa75`, and `/dev/components` carries `noindex` and `nofollow`.
- Locally: lint, typecheck, gates, 81 unit tests in each of three time zones, 86 browser tests in Chromium and WebKit.

## Seen red by name

All locally, in both engines. `git diff --quiet -- src` passed after each restore.

- **Task 1** (32px menu item, dialog close, sheet close and drawer button; 500px minimum width on all four overlays): "menu sizes", "dialog sizes", "sheet sizes", "drawer sizes", "menu fits the screen", "dialog fits the screen", "sheet fits the screen", "drawer fits the screen".
- **Task 2, run 1** (28px cells, no `ISOWeek`, orange selected day): "calendar sizes", "calendar starts Monday", "calendar selected day light", "calendar selected day dark".
- **Task 2, run 2** (popover 500px minimum): "calendar fits the screen".
- **Task 3** (no 44px on the toast action, description in the text colour): "toast button size", "toast description colour dark".

Before the component edits, "menu sizes" (28px), the calendar size, Monday and selected-day tests, and both toast tests were also red against the library styles. The dialog, sheet and drawer tests were green from the start, because they reuse the full-size buttons and fields; the deliberate breaks are what show they can fail.

## Hands-on look, 390 by 844

Production build, screenshots in Chromium and WebKit.

- **Calendar, light:** Monday first; 324px wide, on screen, nothing clipped; selected day dark on light; today grey.
- **Calendar, dark:** same layout; selected day light on dark; no orange.
- **Select, light:** list opens below the field (4px gap), as wide as the field, three 44px options, chosen one ticked.
- **Select, dark:** same; list surface is distinct from the card.
- **Drawer, light:** handle visible; title and fields not clipped; primary on top, Cancel 16px above the bottom edge.
- **Drawer, dark:** same; handle and field outlines visible.
- **Menu, dialog, sheet:** on screen in both schemes; destructive item red; titles clear of the close button.
- **Toasts:** bottom centre in Geist; muted description readable in dark; error title and icon red; Undo outlined and 44px.
- No console errors.

**One fault found and fixed:** "Try again" inside the error alert was red, so it read as a destructive action (`3a7fa75`).

## Deviations from Plan

**1. [Rule 1 - Bug] Outline button inherited the alert's red text**
- `button.tsx`: the outline variant now sets `text-foreground`. Commit `3a7fa75`.

**2. [Rule 1 - Bug] Selected day while hovered**
- A touch screen leaves the tapped day hovered, and the ghost button's hover colours would have drawn over the inverted state. Hover classes were added, and both selected-day tests also check the hovered day.

**3. Sheet header has 56px of right padding, not 40px**
- The sheet header has no outer padding as the dialog's content does. At 40px a long title would run 12px under the close button. Both now leave 56px from the edge.

**4. [Rule 2 - Contract] Text is no longer faded with opacity**
- Removed the 90% red on the error alert's description and the 70% on a second line inside a calendar day.

**5. Small choices within the contract**
- Swipe handle on by default; calendar arrows have 20px icons; "Try again" sits under the alert text, because the library's corner slot is too small for a 44px button.
- "toast button size" raises all three toasts and also checks that each is on screen.
- Sample copy the contract does not give was written for the default alert, the plain and error toasts, the menu items and the sheet ("Week notes"). The undo sample stays up for 10 seconds.

**6. Addition from review (requested during execution)**
- The disabled select and switch samples now dim their labels, as the disabled input does. The disabled radio and textarea samples already did; the disabled toggles have no separate label. No component change was needed.

**Total deviations:** 6, none changing scope.

## Known Stubs

None. Buttons on the test page do nothing on purpose.

## Not verified

- No real iPhone: drawer swipe, keyboard covering a drawer field, whether opening a dialog or sheet raises the keyboard, thumb use of the calendar (plan 02-08).
- The select list has only three options, so scrolling inside it was not tried.
- The screenshots predate the outline button fix; only the error alert was looked at again (WebKit, dark).
- Nothing was looked at by eye at 360px; the fit tests cover it.
- Contrast was judged by eye, not measured.

## Next Phase Readiness

- **02-08, on the phone:** try drawer swipe-down and typing in its fields; toasts near the home indicator; calendar taps.
- The layout does not set `viewport-fit=cover`, so `env(safe-area-inset-bottom)` is 0 and the drawer footer gets its 1rem. Revisit if the app goes edge to edge (Phase 9).
- Phase 6: Sonner's default 4 seconds is probably short for a real undo. Move `<Toaster />` to the root layout then.
- In Base UI's dialog and sheet on desktop, the first field takes focus on opening.
- `gate` still does not block releases until plan 02-07.

---
*Phase: 02-foundations-and-gates*
*Completed: 2027-01-01*

## Self-Check: PASSED
