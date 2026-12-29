# Walking Skeleton — MacroWeek

**Phase:** 1
**Generated:** 2026-12-29

## Capability Proven End-to-End

A public HTTPS URL (Vercel) serves a Next.js 16 app; a `CRON_SECRET`-guarded Route
Handler on that URL performs a real write to a Supabase Postgres table (`keep_alive`) and
reports the server's own Node runtime version and deploy region back to the caller — and a
client holding only the publishable key proves it cannot read that table (RLS enabled, no
policies).

## Architectural Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Framework | Next.js 16.5.3, App Router, TypeScript 6.0.3 strict, `src/` layout | Pinned per `CLAUDE.md` / Charter Correction C1; TypeScript held below the `<6.1.0` peer ceiling `typescript-eslint`/`eslint-config-next` require (C5) — `latest` resolves to TS 7 and is a hard install failure |
| Data layer | Supabase Postgres, cloud-only this phase | `supabase db push` against the cloud project is the primary migration path this phase (RESEARCH.md § Resolved Deferred Questions #1); a local Docker stack is deliberately deferred to Phase 2, where the pgTAP harness first needs something to run against offline |
| Secret-key boundary | `src/lib/supabase/admin.ts` — the one sanctioned `sb_secret_...` module | `import "server-only"` as its literal first line, imported by exactly one file (`app/api/keep-alive/route.ts`); established now per D9/D-I so Phase 2's `no-restricted-imports` ESLint rule has a boundary to enforce against |
| Deployment target | Vercel Hobby, region read back from the deployed function (`process.env.VERCEL_REGION`), never hardcoded | The developer's physical location is recorded nowhere in `.planning/`; Supabase's project `--region` is derived from the Vercel project's actual runtime region so the two platforms co-locate |
| Operational route shape | One permanent, guarded route (`/api/keep-alive`) doing triple duty — version/region report, keep-alive write, unauthenticated-rejection — rather than a separate public `/api/health` | Avoids an unauthenticated information-disclosure surface for `process.version`; one file, two incremental commits (stub, then DB-wired) |
| Directory layout | `src/app/{layout.tsx,page.tsx,globals.css,api/keep-alive/route.ts}` + `src/lib/supabase/admin.ts` + `supabase/migrations/` | Everything else in `ARCHITECTURE.md`'s full tree — `(auth)`, `(app)`, `src/lib/db/*`, `src/lib/domain/*` — belongs to later phases and is not scaffolded speculatively now |

## Stack Touched in Phase 1

- [x] Project scaffold (`create-next-app`, TS strict, Tailwind, `src/`, App Router, lint, typecheck)
- [x] Routing — one real route (`/api/keep-alive`), plus the scaffold's own `/` as the public half of criterion 1
- [x] Database — one real write (admin client `upsert` into `keep_alive`) AND one real read proving zero rows under RLS (publishable-key `curl`)
- [~] UI — **no interactive UI element this phase, by design.** CONTEXT.md's phase boundary explicitly excludes the design system, `next-themes`, and all forms/components from Phase 1 (they are Phase 2+). The equivalent "trigger" in this phase is an authenticated HTTP request (cron or `curl`) against the keep-alive route, not a UI click. This is a locked decision from `/gsd:discuss-phase`, not a scope reduction taken unilaterally here.
- [x] Deployment — live on Vercel production, with a public GitHub repo wired for continuous deployment

## Out of Scope (Deferred to Later Slices)

- The design system, theme tokens, `next-themes`, 44px touch sizes — Phase 2
- `src/lib/domain/week.ts`, the branded `IsoDate` type — Phase 2
- The pgTAP harness and the five CI greps (`weekStartsOn`, `.toISOString().slice`, Supabase-client import boundary, deprecated auth-helpers, `engines.node`↔`.nvmrc` in CI) — Phase 2
- A local Docker Supabase stack (`supabase start`) — deferred until Phase 2's pgTAP harness needs one
- `shadcn/ui` init + component generation, `next-themes`, `zod`, `react-hook-form`, `recharts`, `date-fns`, `lucide-react` — not installed this phase; each has no in-scope consumer until the design-system/forms/charts phases that need them
- All auth — Google OAuth, `src/proxy.ts`, the `profiles` table, closing signup server-side, the `auth.users` canary — Phase 3
- A `.github/workflows/ci.yml` file — deferred to Phase 2 per RESEARCH.md § Resolved Deferred Questions #3; this phase's equivalent checks (clean `npm ci`, secret-prefix grep) are hand-run, scripted shell commands instead

## Subsequent Slice Plan

Each later phase adds one vertical slice on top of this skeleton without altering its architectural decisions:

- Phase 2: Date module, touch-sized design system, theme tokens, and the CI gates (pgTAP harness, five greps) that make silent breakage structurally impossible
- Phase 3: Google OAuth sign-in, session persistence, server-side-closed signup
- Phase 4: Addressable, navigable week with training/rest-day targets
- Phase 5 (★ Core Value): The week screen — each day's log beside the target for that day's type
- Phase 6–10: Cardio, weekly reflection, trends/bodyweight, PWA install, hardening
