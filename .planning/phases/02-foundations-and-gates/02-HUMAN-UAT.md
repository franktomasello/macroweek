---
status: partial
phase: 02-foundations-and-gates
source: [02-08-PLAN.md]
started: 2027-01-01
updated: 2027-01-01
---

## Current Test

[awaiting the user's iPhone]

The user asked Claude to do these checks. Claude cannot operate a physical iPhone, and Xcode is not
installed on this Mac, so there was no simulator either. They were run on the live site in Playwright's
WebKit with iPhone 15 settings. That is evidence, not a pass: plan 02-08 stays open.

## Tests

### 1. Dark start, and following the phone's setting (APP-02)
expected: dark at once with no white flash; changes without a reload
evidence: every one of 14 recorded frames was dark. Light and back to dark both applied without a reload.
missing: a cold start on the phone itself
result: [pending]

### 2. No zoom when a field is tapped
expected: the keyboard appears and the page does not zoom in
evidence: all 12 fields on the page and both in the drawer have 16px text. iOS zooms in only below 16px.
missing: WebKit on a Mac never zooms, so the tap itself proves nothing
result: [pending]

### 3. Calendar
expected: weeks start on Monday; days are easy to hit
evidence: Mo to Su, every day 44px. **Found and fixed:** with Safari's toolbars showing, the last week
hung 53px below the screen (`7ed3996`). Repeated on the live site after the fix: all of it is on screen.
missing: a real thumb
result: [pending]

### 4. Select
expected: opens below its field; the page behind does not move
evidence: opens 4px below the field; scrolling over the list moved the page 0px.
missing: scrolling a long list. The sample has only three options.
result: [pending]

### 5. Drawer
expected: the focused field stays above the keyboard; swiping down closes the drawer
evidence: a touch swipe down closed it in Chromium. Both fields take focus in WebKit.
missing: **the keyboard. No tool here can show it, so this is the one check with no evidence.**
result: [pending]

## Summary

total: 5
passed: 0
issues: 0
pending: 5
skipped: 0
blocked: 0

## Gaps
