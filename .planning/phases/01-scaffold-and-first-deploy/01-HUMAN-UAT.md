---
status: partial
phase: 01-scaffold-and-first-deploy
source: [01-VERIFICATION.md]
started: 2027-01-01T16:46:58Z
updated: 2027-01-01T16:46:58Z
---

## Current Test

[awaiting the user]

## Tests

### 1. Replace the legacy Supabase key in production
expected: `SUPABASE_SECRET_KEY` holds an `sb_secret_` key in `.env.local` and in the Vercel Production environment, the site is redeployed, and `keep_alive.pinged_at` shows a new date after the next 07:00 to 07:59 UTC run. Read the row before calling the route.
why: Supabase plans to remove legacy `service_role` keys in early 2027. After that the daily write fails and the free project can be paused. The uptime check would stay green, because it only looks for 200 and 401.
result: [pending]
note: the user put this off on 2027-01-01 ("skip this for now"). Do not ask again before Phase 4, the first phase that stores real data, unless Supabase announces a removal date.

## Summary

total: 1
passed: 0
issues: 0
pending: 1
skipped: 0
blocked: 0

## Gaps
