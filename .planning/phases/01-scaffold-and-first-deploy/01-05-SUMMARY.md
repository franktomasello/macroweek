---
phase: 01-scaffold-and-first-deploy
plan: 05
status: complete
completed: 2026-12-31
tasks_completed: 3
tasks_total: 3
---

# Plan 01-05 Summary: cron, uptime monitor, verification sweep

- **Task 1:** `vercel.json` registers `/api/keep-alive` daily at `0 7 * * *`. `npx vercel crons ls`
  lists it, and the first unattended run wrote a row at 2026-12-31 07:41:05 UTC.
- **Task 2:** `.github/workflows/uptime.yml` is scheduled twice an hour and checks that the public page returns 200
  and that the keep-alive route returns 401 without its secret. First run on GitHub passed
  (run 53006805361).
- **Task 3:** Verification sweep passed, results in commit `526c83c`. The publishable key gets
  `401 / 42501`, not the `200 []` the plan expected. That is stricter and still reads zero rows.

## Key files

- created: `vercel.json`, `.github/workflows/uptime.yml`

## Deviations

**GitHub Actions instead of UptimeRobot.** `01-CONTEXT.md` allows any free monitor that needs no
payment method. This one needs no new account or key. What differs:

- It is scheduled every 30 minutes, not every 5, and GitHub skips many scheduled runs. In the first
  9.5 hours only 1 of about 19 ran (checked 2027-01-01 02:51 UTC). Treat it as a check every few hours,
  so an outage could go unreported for that long. UptimeRobot would be faster if that matters.
- A failed run emails whoever last edited the schedule, if their GitHub notifications allow it.
- GitHub disables schedules in a public repo after 60 days without activity.
  Re-enable with `gh workflow enable uptime.yml`.

The check was run against the live site (pass) and against a missing deployment, a DNS failure and
a site without the route (all fail), so a red result is known to be reachable.

## Still open for the phase

Criterion 3 needs a second unattended cron run. See Deferred Items in STATE.md. This plan's job was
to date that deferral, not to wait for it.

## Self-Check: PASSED
