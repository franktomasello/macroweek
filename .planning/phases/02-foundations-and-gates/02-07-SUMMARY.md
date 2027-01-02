---
phase: 02-foundations-and-gates
plan: 07
subsystem: infra
tags: [vercel, deployment-checks, github-actions, release]

requires:
  - phase: 02-foundations-and-gates
    provides: "CI workflow with the gate job (02-01) and a live public page (02-04)"
provides:
  - "Vercel gives a production build the live address only after the GitHub check gate passes (D-12)"
  - "Releases section in CLAUDE.md: gate, rollback, the Instant Rollback trap, Force Promote"
affects: [every later push to main]

tech-stack:
  added: []
  patterns:
    - "A red main stays at the last good version; the fix is a revert or a new commit"

key-files:
  created: []
  modified:
    - CLAUDE.md

key-decisions:
  - "Vercel Deployment Check on the Hobby plan, not the fallback with a deploy token in GitHub"

requirements-completed: []

completed: 2027-01-01
---

# Phase 2 Plan 07: Release check Summary

**A version that fails its tests no longer reaches the live site. This was shown with one failing commit, which Vercel built and held.**

## The user's choice

The user answered the checkpoint with "just do all of this for me", quoting the release check and
its proof. That was taken as `approve-cli`.

## The check, as read back from Vercel

`chk_c6abe59d-0afe-48da-8394-d856f884c305`: name `gate`, requires `none`, blocks `deployment-alias`,
targets `production`, source GitHub check `gate`, timeout 1800 seconds.

## Proof

| Step | Commit | Result |
|---|---|---|
| Live before | `2d65b0a` | Served, tests green |
| Failing commit | `9954922` | [Run 53259250767](https://github.com/franktomasello/macroweek/actions/runs/53259250767): `static` and `gate` failed, `db` and `e2e` passed |
| Held build | `9954922` | `dpl_FRp6Em8epU7coH14dRppKvnqmSj3`, `READY` / `STAGED`, never promoted |
| Live page while held | `2d65b0a` | 15 of 15 samples over 124 seconds: old commit served, page text present, marker absent |
| Revert | `974e128` | [Run 53259776185](https://github.com/franktomasello/macroweek/actions/runs/53259776185) green. Live by itself within 10 seconds of the run ending |

- The samples were counted only after the build was ready and the run had failed. The live page was also
  unchanged in every look before that, while the tests were still running.
- A local build of the failing commit did contain the marker, so its absence online means something.
- The code after the revert is identical to `2d65b0a`.

## Task Commits

1. **Task 1, Releases section:** `5afc432` (docs)
2. **Task 2, approval:** no commit
3. **Task 3, proof:** `9954922` (test), `974e128` (revert), `0744488` (docs: the check is on)

## Deviations from Plan

- Run by the orchestrator itself, not by a separate executor.

## Not covered

- The hold was seen for a failed run. It was not tried with a cancelled run or one that never starts.
  The research assumes such a build stays held, with Force Promote in the dashboard as the way out.
- Instant Rollback was not tried. Its side effect is described from Vercel's documentation.

## Next

02-08, the iPhone checks.
