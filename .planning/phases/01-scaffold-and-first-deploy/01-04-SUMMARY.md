---
phase: 01-scaffold-and-first-deploy
plan: 04
status: complete
completed: 2026-12-30
tasks_completed: 3
tasks_total: 3
---

# Plan 01-04 Summary: Supabase project, migration 001, keep-alive wiring

## What was built

The keep-alive chain is live end to end. `GET /api/keep-alive` on the production
deploy returns `{"ok":true,"nodeVersion":"v24.24.0","region":"iad1"}` and writes a
real row to Postgres — verified by reading `pinged_at` back out of the cloud
database (`2026-12-30 16:40:45+00`), not by trusting the response body.

- `supabase/migrations/0001_keep_alive.sql` — single-row `keep_alive` table, RLS
  enabled with zero policies, `anon`/`authenticated` revoked, `service_role`
  granted select/insert/update
- `src/lib/supabase/admin.ts` — `import "server-only"` as literal line 1, reads
  `SUPABASE_SECRET_KEY` (never `NEXT_PUBLIC_`-prefixed)
- `src/app/api/keep-alive/route.ts` — fail-closed bearer check, timing-safe
  comparison, Supabase failure captured as `ok:false` rather than thrown
- Production env: `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `CRON_SECRET`

## Key files

- created: `supabase/migrations/0001_keep_alive.sql`, `src/lib/supabase/admin.ts`
- modified: `src/app/api/keep-alive/route.ts`

## Commits

- `3707aa1` feat(01-04): add migration 001, admin.ts, and extend keep-alive route
- `8e2b1f5` fix(01-04): capture Supabase failures as ok:false instead of throwing
- `daf43c6` fix(01-04): fail closed when CRON_SECRET is absent
- `bfb8fa8` fix(01-04): grant service_role DML on keep_alive

## Deviations

**1. Used the pre-existing Supabase project instead of creating `macroweek`.**
Task 1 specified `supabase projects create macroweek`. The supplied
`SUPABASE_ACCESS_TOKEN` is read-scoped: `POST /v1/projects` returns a bare 403
(confirmed identically via the CLI with `--debug` and a raw `curl`, so not a CLI
bug), while `GET /v1/projects` returns 200. Not a quota issue — only one project
existed in the org, and free tier allows more. Approved by the developer at a
checkpoint: the signup-default project `wejtecngymkmmiqdaeja` was already
`us-east-1` (the correct match for Vercel's `iad1`, captured in 01-03),
ACTIVE_HEALTHY, Postgres 17.12, and empty. Its display name is still
"franktomasello's Project" and is renameable in dashboard settings.

**2. Migration applied via the Management API, not `supabase db push`.**
`supabase link` needs the project's DB password, which was auto-generated at
signup and never surfaced. `POST /v1/projects/{ref}/database/query` was within
the token's scope (201), so the migration file was applied verbatim through it.
Consequence: **`supabase/config.toml` was never created and the project is not
CLI-linked.** A future `supabase db push`, `supabase gen types`, or the
`db:types` npm script will need linking first. The generated
`SUPABASE_DB_PASSWORD` in `.env.local` does NOT match this project — it was
minted for the `macroweek` project that was never created. Treat it as stale.

**3. `SUPABASE_SECRET_KEY` holds the legacy `service_role` JWT, not `sb_secret_…`.**
CLAUDE.md requires `sb_publishable_…`/`sb_secret_…` and notes the legacy JWT keys
are deprecated with removal targeted early 2027. The API returns the `sb_secret_`
value **masked** (contains literal `·` characters; `?reveal=true` did not
unmask it under this token's scope), and the masked string was briefly pushed to
production before being caught and replaced. The `service_role` JWT comes back
unmasked and works. **Action required before early 2027:** copy the real
`sb_secret_…` from the dashboard into `.env.local` and re-push to Vercel.

**4. `grant select, insert, update … to service_role` added to the migration.**
Not in the plan's `<interfaces>` block, but without it the feature does not work
at all (Rule 2 — missing critical functionality). See below.

## What surprised us

**BYPASSRLS does not bypass table GRANTs.** The upsert failed in production with
`42501 permission denied for table keep_alive` under every key. The cause was not
authentication and not RLS — `service_role` has `rolbypassrls=true` — but the
table ACL:

```
before: {postgres=arwdDxtm/postgres, service_role=Dxtm/postgres}
after:  {postgres=arwdDxtm/postgres, service_role=arwDxtm/postgres}
```

`service_role` held only truncate/references/trigger/maintain. Supabase's default
privileges did not grant it DML on a table created through the Management API
query endpoint.

**The local validation had a blind spot.** Migration 0001 had been applied to
real Postgres 17.12 in Docker and passed 8/8 security probes before this — but
`current_user` there was `postgres`, the table owner, holding `arwdDxtm`. An
owner-role test structurally cannot observe a service_role grant failure. This is
the same "it works as superuser" trap CLAUDE.md warns about for the Supabase SQL
editor, reproduced in a local harness built specifically to avoid it. **Lesson
for Phase 4+: every RLS/grant test must assert as `service_role`, `anon`, and
`authenticated` explicitly — never as the table owner.**

## Verification

| Check | Result |
|---|---|
| Authorized `GET /api/keep-alive` | `{"ok":true,"nodeVersion":"v24.24.0","region":"iad1"}` |
| Row written to cloud DB | `id=1, pinged_at=2026-12-30 16:40:45+00` |
| Unauthenticated | 401 |
| `anon` select via PostgREST | 401 |
| `service_role` upsert via PostgREST | 201 |
| RLS / policies | enabled / 0 |
| `anon`+`authenticated` grants | NONE |
| lint / typecheck / build | exit 0 |

## Self-Check: PASSED
