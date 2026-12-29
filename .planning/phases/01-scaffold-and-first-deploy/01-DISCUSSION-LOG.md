# Phase 1: Scaffold and first deploy - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-29
**Phase:** 1-Scaffold and first deploy
**Areas discussed:** Provisioning split

**Areas offered but not selected:** Local dev database, Ops routes + cron, CI scope in Phase 1
(carried into CONTEXT.md `<deferred>` as open questions for the planner).

---

## Area selection

| Option | Description | Selected |
|--------|-------------|----------|
| Provisioning split | Which external setup the executor scripts vs. which lands as a browser checklist | ✓ |
| Local dev database | Local Supabase stack via Docker vs. dev pointing straight at the cloud project | |
| Ops routes + cron | Version-route shape and keep-alive mechanics (table shape, cron time, monitor) | |
| CI scope in Phase 1 | Minimal workflow now vs. all gates deferred to Phase 2 | |

---

## Provisioning split

### Q1 — Handling browser-only setup across four external accounts

| Option | Description | Selected |
|--------|-------------|----------|
| Token-first, then script | One upfront browser session to log in and collect credentials; every subsequent step is a scripted, verifiable command | ✓ |
| Checklist you work through | Plan writes a numbered SETUP.md of dashboard steps; executor pauses at a checkpoint | |
| Script everything possible | Install vercel + supabase CLIs as devDependencies and drive everything from commands | |
| You decide | Claude picks the posture based on criterion verifiability | |

**User's choice:** Token-first, then script
**Notes:** Trades one unavoidable interactive block for a reproducible remainder, so the
five success criteria are verified by commands rather than self-report. → CONTEXT D-01.

### Q2 — Where credentials live

| Option | Description | Selected |
|--------|-------------|----------|
| `.env.local` as single source | Already gitignored via `.env*.local`; production values pushed from there with `vercel env add` | ✓ |
| Shell session only, nothing on disk | Strongest against stray commits, but a resumed phase silently loses credentials mid-run | |
| Secret manager wrapper | 1Password/Keychain via `op run`; best hygiene but adds a dependency before the first scaffold | |
| You decide | Claude picks based on resumability vs. the bundle-grep criterion | |

**User's choice:** `.env.local` as single source
**Notes:** One file to audit, survives across sittings. → CONTEXT D-02.

### Q3 — GitHub repo visibility

| Option | Description | Selected |
|--------|-------------|----------|
| Public from day one | Portfolio purpose served from the first commit; makes secret-hygiene criteria real. `.planning/` is public too | ✓ |
| Private until Phase 10 | Flip to public once the history has been hardened; delays the external forcing function | |
| Public code, planning kept out | Reviewers see the codebase without the spec trail; splits history across two places | |
| You decide | Claude picks based on PROJECT.md's dual purpose | |

**User's choice:** Public from day one
**Notes:** `.planning/` being public was accepted deliberately — the decision trail is the
differentiator for a spec-driven project. → CONTEXT D-03.

### Q4 — Closing the phase against the two-cron-runs criterion

Raised because Hobby cron is daily-granularity and best-effort, so success criterion 3
needs 24–48h of wall clock, which collides with CLAUDE.md's "verify in one sitting" rule.

| Option | Description | Selected |
|--------|-------------|----------|
| Code-complete now, cron verified later | Criterion 3 becomes a dated deferred UAT item checked before Phase 2's verification gate | ✓ |
| Prove the route, trust the schedule | Two authenticated curls prove the write path; weakens the criterion the risk exists for | |
| Phase stays open until it's true | Strictest reading, but stalls the roadmap two days at the very start | |
| You decide | Claude writes the closure rule into CONTEXT.md | |

**User's choice:** Code-complete now, cron verified later
**Notes:** Deferred to *before Phase 2's verification gate*, not before Phase 2 starts, so
the roadmap does not stall. The `curl` checks remain required for criteria 4 and 5 — they
simply do not substitute for criterion 3. → CONTEXT D-04.

### Q5 — Continue or wrap up

| Option | Description | Selected |
|--------|-------------|----------|
| More questions | Settle region and uptime-monitor choice | |
| Ready for context | Claude chooses both and records them as discretion items | ✓ (via free text) |

**User's choice:** "whatever you think is best" — interpreted as Ready for context.

---

## Claude's Discretion

- **Region** — the binding constraint is that Supabase and Vercel regions *match*, not which
  one. Derive Supabase's `--region` from the region the Vercel project is actually created
  in and assert agreement; do not hardcode a geography, as the developer's location is not
  recorded in `.planning/`.
- **Uptime monitor** — default to UptimeRobot's free tier (email signup, no card). Any free
  monitor needing no payment method satisfies criterion 3; the choice is not load-bearing.

## Deferred Ideas

The three unselected gray areas, carried into CONTEXT.md `<deferred>` for the planner:

- **Local dev database** — local Supabase stack via Docker vs. cloud-only; determines whether
  `supabase db push` or `db reset` is the primary migration path.
- **Operational route shape** — `/api/health` permanent vs. throwaway, public vs. guarded;
  `keep_alive` table shape, cron time of day, and whether the `auth.users` canary is wired
  here or in Phase 3.
- **CI scope in Phase 1** — minimal workflow now (install, build, `engines.node`↔`.nvmrc`,
  `.next/static/` secret grep) vs. deferring all of it to Phase 2.

No out-of-scope capabilities were raised; discussion stayed inside the phase boundary.
