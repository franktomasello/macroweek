---
phase: 02-foundations-and-gates
audited: 2027-01-01
threats_total: 20
threats_closed: 20
threats_open: 0
unregistered_findings: 4
unregistered_open: 0
head_audited: 357fb4d
---

# Phase 2 Security Audit

All 20 threats in the registers of plans 02-01 to 02-08 are CLOSED. Four risks that the registers do
not cover are listed under Unregistered findings. The first two are the ones to act on.

Run URLs below are under `https://github.com/franktomasello/macroweek/actions/runs/`.
`S2-0x` means `02-0x-SUMMARY.md`.

## Threat register

| ID | Category | Severity | Disposition | Status | Evidence |
|----|----------|----------|-------------|--------|----------|
| T-2-01 | Tampering | high | mitigate | CLOSED | `.github/workflows/ci.yml:33,37,66,70,89,93,108` are the only `uses:` lines, all `actions/*` at a full SHA. Each SHA matches the tag in its comment (read from GitHub). `uptime.yml` uses no action. |
| T-2-02 | Elevation of privilege | high | mitigate | CLOSED | `ci.yml:16-18` (push and dispatch only), `:20-21` (`contents: read`), `:35,68,91` (`persist-credentials: false`); no `secrets.` reference. `uptime.yml:16` `permissions: {}`. Repository default token is read-only and there are no Actions secrets. |
| T-2-03 | Tampering | high | mitigate | CLOSED | `ci.yml:115-122` (`always()`, fails on failure, cancelled, skipped); `scripts/check-gates.mjs:197,202`. Seen red: run 53169189993. |
| T-2-04 | Information disclosure | medium | mitigate | CLOSED | `check-gates.mjs:168,173-190`; `ci.yml:43,75,98` run it before `npm ci`. The current lockfile has no `resolved` URL off registry.npmjs.org. This closes the lockfile only; see U-1. |
| T-2-05 | Tampering | low | mitigate | CLOSED | `src/lib/domain/week.ts:16-37`; tests `week.test.ts:54-74`. |
| T-2-06 | Repudiation | medium | mitigate | CLOSED | `package.json:14` (three zones); `week.test.ts:24-28` asserts the offset, `:76-86` year and month edges, `:129` onwards DST. |
| T-2-07 | Tampering | high | mitigate | CLOSED | `ci.yml:79,81` use a local database only; no credential, `link`, `--remote` or `db push` in CI or tests; `supabase/.temp` holds no project link. `package.json:17` (`db:types`) has `--remote`, but is manual, only reads the schema and is not called by CI. |
| T-2-08 | Elevation of privilege | high | mitigate | CLOSED | `supabase/tests/database/keep_alive.test.sql:9-44`, `rls_harness.test.sql:17-46`, `all_tables.test.sql:6-11`. Broken-policy proof: run 53170812767 (`db` and `gate` failed). Gap for views and functions: U-3. |
| T-2-09 | Tampering | high | mitigate | CLOSED | Proof commit `d5f53ce` is not an ancestor of `main`; origin has only `main`; one worktree. |
| T-2-SC | Tampering | high | mitigate | CLOSED | Approval recorded at `02-04-SUMMARY.md:61-63`; the diff of `968ce76` adds the ten approved direct packages (`package.json:20-50`) at the approved versions. |
| T-2-10 | Information disclosure | medium | mitigate | CLOSED | Same as T-2-04. Every commit from `a5189a0` on that changed the lockfile has no foreign URL. |
| T-2-11 | Information disclosure | low | accept | CLOSED | Reason still holds: `ci.yml:106-112` uploads only on failure; the `e2e` job has no env values or secrets; the pages hold sample data. |
| T-2-12 | Tampering | high | mitigate | CLOSED | `ci.yml:108`, `actions/upload-artifact` at `cf430e0...`, which is tag v7.0.2. |
| T-2-13 | Information disclosure | low | mitigate | CLOSED | `src/app/dev/components/page.tsx:8` (noindex, nofollow); `showcase.tsx:3-99` imports no Supabase, data or server module; no `process.env` or `"use server"` there; `eslint.config.mjs:78-81` bans Supabase. The move behind sign-in is recorded at `02-CONTEXT.md:69`, but Phase 3 in ROADMAP.md does not list it. |
| T-2-14 | Information disclosure | low | mitigate | CLOSED | `showcase.tsx:429-456,516-550`: static text; no `<form>`, `action=` or request; toast handlers are empty. |
| T-2-15 | Tampering | high | mitigate | CLOSED | Run 53259250767 (commit `9954922`, `gate` failed); GitHub shows Vercel status "Checks for Deployment have failed" on that commit; `02-07-SUMMARY.md:52-54` records the build held. The Vercel setting itself was not re-read. |
| T-2-16 | Tampering | low | mitigate | CLOSED | Reverted in `974e128` (no diff against `2d65b0a`; marker absent from `src/`); run 53259776185 green. |
| T-2-17 | Denial of service | medium | mitigate | CLOSED | `CLAUDE.md:159-169` (rollback, Instant Rollback trap, Force Promote); `02-07-SUMMARY.md:55` records `974e128` going live, and GitHub shows its Vercel status as success. |
| T-2-18 | Elevation of privilege | high | transfer | CLOSED | The fallback was not chosen (`02-07-SUMMARY.md:26`), so no deploy token was made: no Actions secrets, none referenced in workflows. Nothing is left to transfer. |
| T-2-19 | Information disclosure | low | accept | CLOSED | Reason still holds: sample values only, as T-2-13. |

## Accepted risks log

| ID | Risk | Reason | Reopen when |
|----|------|--------|-------------|
| T-2-11 | A failed run's Playwright report is downloadable from the public repository. | Sample pages only; uploaded on failure only. | Browser tests sign in or show real data (Phase 3). |
| T-2-19 | The test page is reachable on the live site. | Sample values only. | It imports data or a server action, or is still public after Phase 3. |

## Unregistered findings

None of these is a missing declared mitigation.

### U-1 (medium): the private mirror host is in the public repository

- A Phase 1 document on `origin/main` contained the host, and so do lockfiles in the early history.
- The origin is Phase 1. The Phase 2 gate checks the current lockfile only, so nothing reports either.

### U-2 (medium): the secret key and `admin.ts` can be reached without tripping a gate

Each case below was run through ESLint and the dynamic-import and auth-helpers gates, and passed:

- A file in `src/lib/db` creates its own client with `process.env.SUPABASE_SECRET_KEY`. This is the
  likeliest one: it looks like a normal data-layer file and bypasses RLS.
- A file outside `src/` (for example `lib/x.ts`) re-exports `src/lib/supabase/admin`, and a file in
  `src/` imports it by relative path. Neither the ESLint layers nor the gates look outside `src/`.
- `@/lib/supabase/./admin` or `@/lib/supabase//admin` from the data layer (`eslint.config.mjs:45`).
- `// eslint-disable-next-line no-restricted-imports`.
- A computed `import()` path (already noted in `02-01-SUMMARY.md`).

Also, nothing fails if `import "server-only"` is removed from `admin.ts:1`. `require()` is blocked by
`@typescript-eslint/no-require-imports`. The bundler was not run, so it is not confirmed that the
odd paths resolve in a build. No current file does any of this.

Fix: a gate that allows the text `SUPABASE_SECRET_KEY` only in `admin.ts`, and requires its first
line to be `import "server-only"`.

### U-3 (low): the database sweep sees tables only

`all_tables.test.sql:9` checks `relkind in ('r','p')`. A later view without
`security_invoker = on`, granted to `authenticated`, would return every user's rows with CI green. A
`security definer` function in `public` is executable by `anon` unless revoked, and is not checked
either. No view or function exists today. Add both checks with the first Phase 4 migration.

### U-4 (low): nothing keeps the workflow protections in place

`checkGateNeeds` does not look at triggers, `permissions`, `persist-credentials` or SHA pinning, and
the repository allows all actions with SHA pinning not required. A later edit adding a tag-pinned
third-party action or a `pull_request_target` trigger would pass `gate`. Turning on "Require actions
to be pinned to a full-length commit SHA" in the repository settings closes the pinning part.

## Executor threat flags

No Phase 2 summary has a `## Threat Flags` section.

## Already tracked

- Production still uses the legacy `service_role` key (`01-HUMAN-UAT.md`).
- There is no Content-Security-Policy yet (Phase 10).
- The remote migration ledger is empty (WR-06).
- Public signup on the live project is closed in Phase 3.

## Not checked

- Current Vercel settings: the Deployment Check, deployment protection, and which environment
  variables preview builds receive. The live Supabase project was not contacted.
- Secret values. `.env.local` and `.npmrc` were not opened. Git history was searched for common key
  formats, and the existing `.next/static` for secret variable names and key prefixes, with no hit.
  No fresh build was made.
- Tests, pgTAP and builds were not run. Run conclusions were read from GitHub, not their logs.
- A cancelled or skipped job holding a release has never been demonstrated.
- `npm audit` was not re-run.

## Resolution (2027-01-01)

| Finding | Outcome |
|---------|---------|
| U-1 | Removed from the current files. History is left alone: it holds a host name and a package feed path that calls itself public, with no credential, so a rewrite and force push would cost more than it gains. Rated low after that check. |
| U-2 | Fixed in `738842e`. `checkImports` follows each import to where it ends up, reads re-exports and `import()`, refuses a computed path and anything outside `src/`, and ignores `eslint-disable`. `checkSecretKey` allows `SUPABASE_SECRET_KEY` in `admin.ts` only and requires `server-only` on its first line. |
| U-3 | Fixed in `738842e`. `all_tables.test.sql` also fails on a view without `security_invoker`, a materialized view and a `security definer` function in `public`. |
| U-4 | Fixed in `738842e`. `checkWorkflows` fails on an unpinned action, missing or writable permissions, `pull_request_target` and `workflow_run`. The GitHub repository setting was not changed. |
| T-2-13 | Moving the test page behind sign-in is now in the Phase 3 notes of ROADMAP.md. |

Proof: with each of the 12 new rules switched off in turn, its own test failed.
[Run 53260929706](https://github.com/franktomasello/macroweek/actions/runs/53260929706) is green on the fix.
[Run 53260932017](https://github.com/franktomasello/macroweek/actions/runs/53260932017), with an unsafe view
and function added on a throwaway branch, failed on "every public view runs as the person asking" and
"no public function runs with its owner's rights". A materialized view was not tried.

Someone who means to get around these checks still can, for example by building the variable's name
from parts. They stop mistakes, not intent.
