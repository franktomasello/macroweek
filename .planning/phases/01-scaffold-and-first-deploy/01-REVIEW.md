---
phase: 01-scaffold-and-first-deploy
reviewed: 2026-12-30T17:30:38Z
depth: standard
files_reviewed: 12
files_reviewed_list:
  - src/app/api/keep-alive/route.ts
  - src/lib/supabase/admin.ts
  - supabase/migrations/0001_keep_alive.sql
  - vercel.json
  - next.config.ts
  - vitest.config.ts
  - eslint.config.mjs
  - tsconfig.json
  - package.json
  - src/app/layout.tsx
  - src/app/page.tsx
  - src/app/globals.css
findings:
  critical: 1
  warning: 9
  info: 11
  total: 21
status: issues_found
---

# Phase 01: Code Review Report

**Reviewed:** 2026-12-30T17:30:38Z
**Depth:** standard
**Files Reviewed:** 12
**Status:** issues_found

## Resolution (added 2026-12-31, after the review)

The findings below are the reviewer's original text. This table records what testing showed.

| Finding | Outcome |
|---------|---------|
| CR-01 | **Fixed in `a5189a0`; severity overstated.** All 568 `resolved` URLs now point at `registry.npmjs.org`. The old host serves packages anonymously, so its name grants no access. Consequence 2 is wrong: `npm ci` with the original lockfile, no `.npmrc` and default config exited 0. No history rewrite. |
| WR-01 | Fixed in `16c8cb9`. |
| WR-02 | Fixed. The first attempt (`3c2a56a`) had holes: it missed `@supabase/supabase-js`, missed relative paths, and let `src/lib/db/**` import `admin.ts`. Now one rule per layer, checked with 10 probes (7 blocked, 3 allowed). |
| WR-03 | Open, Phase 2. |
| WR-04 | Fixed: `body` uses Geist. |
| WR-05 | Fixed in `3c2a56a`. |
| WR-06 | Open. Must be resolved before the next migration, see STATE.md. |
| WR-07 | Fixed: `admin.ts` names the missing variable itself. |
| WR-08 | Fixed: title and description. |
| WR-09 | Open, Phase 2 CI gate. |
| IN-01 | **Wrong, do not apply.** `select` is required: with it revoked, the `service_role` upsert fails with `permission denied` (tested on Postgres 17). |
| Other Info items | Not actioned. |

## Summary

The security-critical surface of this phase — the bearer guard on `/api/keep-alive`, the
sanctioned `admin.ts` secret-key module, and migration 0001's RLS/GRANT posture — is
**correct**. I attacked the auth comparison specifically and could not break it: it fails
closed on `null`, empty string, wrong length, wrong scheme case, and duplicate
`Authorization` headers (Node keeps only the first occurrence of `authorization`), and the
byte comparison itself has no bypass. `createAdminClient()` genuinely does throw on unset
env vars — verified at `node_modules/@supabase/supabase-js/dist/index.mjs:515` and `:760`
— so the route comment at `route.ts:36-38` is factually accurate rather than aspirational.
The migration's `enable row level security` is the first security statement in the block,
`anon`/`authenticated` are revoked, and the `on conflict` arbiter resolves to the primary
key `id` exactly as the single-row CHECK requires. `/api/keep-alive` is absent from
`.next/prerender-manifest.json`, so the 200 response is not prerendered or edge-cached.

The one Critical finding is **not** in the code the phase was written to secure. It is in
the supply chain: the committed `package-lock.json` resolves all 568 packages from a
private Azure DevOps Artifacts feed, published to a **public** GitHub repository. This
defeats the entire stated purpose of gitignoring `.npmrc` and breaks Phase 1 success
criterion 2.

Beyond that, the warnings cluster in three places: the keep-alive route discards every
diagnostic about why a ping failed; `eslint.config.mjs` does not implement the
`no-restricted-imports` rule that CLAUDE.md claims enforces the import chain (so the
"sanctioned exception" has no guardrail); and `globals.css` ships the create-next-app
`prefers-color-scheme` theming that CLAUDE.md explicitly identifies as the thing that
silently breaks every Phase 8 chart.

## Critical Issues

### CR-01: Committed lockfile resolves all 568 packages from a private Azure DevOps feed, in a public repo

**File:** `package.json:1` / `.npmrc` (context) — evidence in the committed `package-lock.json`
**Issue:**
`.npmrc` is gitignored specifically so that an internal registry redirect "must not reach
the public repo." That control is ineffective. The lockfile, which **is** committed and
**is** published, carries the internal feed hostname on every single dependency:

```
$ grep -c '"resolved":'              package-lock.json   # 568
$ grep -c 'registry.npmjs.org'       package-lock.json   #   0
$ grep -c 'visualstudio.com'         package-lock.json   # 568
$ git show HEAD:package-lock.json | grep -o '"resolved": "https\?://[^/]*' | sort -u
"resolved": "https://ms-feed-25.pkgs.visualstudio.com
$ gh repo view franktomasello/macroweek --json visibility
{"visibility":"PUBLIC"}
```

Three distinct consequences, in descending order of severity:

1. **Information disclosure, already published and irreversible without history rewrite.**
   An internal Microsoft Azure DevOps Artifacts feed identifier (`ms-feed-25`) is now
   disclosed 568 times in a public repository. The gitignore of `.npmrc` was the stated
   mitigation for exactly this; it does not work, because the lockfile re-states the
   registry independently.

2. **Phase 1 success criterion 2 is false.** "`npm ci` on a fresh clone completes with no
   peer-dependency failures" cannot hold for anyone but this machine. npm's
   `replace-registry-host` only substitutes the configured registry for recognised default
   hosts (`registry.npmjs.org`/`.com`); `visualstudio.com` is not one, so `npm ci` fetches
   directly from the Azure feed. Any clone without feed access fails before peer
   resolution is even reached. The criterion was presumably verified on a machine where the
   gitignored `.npmrc` was still present — the same class of blind spot as the owner-role
   RLS test documented in 01-04-SUMMARY.

3. **Build reproducibility and supply-chain provenance now depend on a third party's
   anonymous-read policy.** Vercel's production build succeeded without `.npmrc`, which
   means the feed currently permits anonymous reads. If that policy changes, or the feed is
   rotated or deleted, every future deploy — including rollbacks and redeploys of the
   current commit — breaks. Separately, every `integrity` hash in the lockfile was recorded
   from a proxy rather than from npmjs, so 01-02's "package legitimacy review before first
   commit" validated versions but not provenance.

**Fix:** Regenerate the lockfile against the public registry, from a shell that does not
see the internal `.npmrc`, then purge the leaked host from history.

```bash
# 1. Regenerate against npmjs only (do not let the repo-local .npmrc apply)
rm -rf node_modules package-lock.json
npm install --registry=https://registry.npmjs.org --userconfig=/dev/null
grep -c 'registry.npmjs.org' package-lock.json   # expect 568
grep -c 'visualstudio.com'   package-lock.json   # expect 0

# 2. Verify criterion 2 the way the criterion means it — in a clean clone,
#    in a directory the internal .npmrc cannot reach:
git clone https://github.com/franktomasello/macroweek.git /tmp/cr2 && cd /tmp/cr2
npm ci --userconfig=/dev/null && npm ls typescript @types/node
```

Then rewrite history to remove the disclosed hostname (`git filter-repo
--path package-lock.json --invert-paths`, re-add the clean lockfile, force-push), or
accept the disclosure explicitly and record it as a known deviation. Add a CI guard so it
cannot recur:

```bash
# fails the build if any non-npmjs resolved host enters the lockfile
! grep -o '"resolved": "https\?://[^/]*' package-lock.json \
  | grep -qv 'registry.npmjs.org'
```

## Warnings

### WR-01: Keep-alive failures are discarded with zero diagnostics

**File:** `src/app/api/keep-alive/route.ts:43-49`
**Issue:** Both failure paths throw away the only evidence of what went wrong. The
PostgREST `error` object is reduced to a boolean at line 46 and then dropped; the `catch {}`
at line 47 binds nothing and logs nothing. This is a sharper consequence than the already-
logged HTTP-200 monitoring gap: with status-code monitoring blind *and* logs empty, a
failing keep-alive produces no signal anywhere. 01-04 had to rediscover `42501` by probing
PostgREST by hand — and the recurrence modes for that exact failure are live (the
`service_role` grant being dropped, the key rotation required before early 2027, the
Supabase project pausing). Each of them currently produces an indistinguishable
`{"ok":false}` and a silent log.

**Fix:**
```ts
let ok = false;
try {
  const supabase = createAdminClient();
  const { error } = await supabase
    .from("keep_alive")
    .upsert({ id: 1, pinged_at: new Date().toISOString() });
  if (error) {
    // code/message only — never the key, never the full client config
    console.error("keep-alive upsert failed", { code: error.code, message: error.message });
  }
  ok = !error;
} catch (err) {
  console.error("keep-alive client construction failed", {
    message: err instanceof Error ? err.message : String(err),
  });
  ok = false;
}
```

### WR-02: ESLint does not implement the `no-restricted-imports` rule CLAUDE.md says enforces the import chain

**File:** `eslint.config.mjs:5-16`
**Issue:** CLAUDE.md § Architecture states the one-way chain is "enforced by an ESLint
`no-restricted-imports` rule." No such rule exists — the config is `nextVitals` + `nextTs`
+ `globalIgnores` and nothing else. The consequence is specific, not theoretical: this
phase introduced `src/lib/supabase/admin.ts`, a module holding an RLS-bypassing secret key,
whose entire safety argument is "imported by exactly one route." That invariant is
currently maintained by memory alone. I verified it holds today (`route.ts:3` is the sole
importer), but nothing fails if a second importer lands during Phase 2.

Phase 2 criterion 5 schedules the gate, so this is a known deferral — but the risk window
is the whole of Phase 2, and the rule is four lines.

Also note `eslint-config-prettier` and `typescript-eslint` are installed as devDependencies
and referenced by neither this config nor any other file (see IN-07).

**Fix:**
```js
{
  files: ["src/**/*.{ts,tsx}"],
  ignores: ["src/lib/db/**", "src/lib/supabase/**"],
  rules: {
    "no-restricted-imports": ["error", {
      patterns: [{
        group: ["@supabase/supabase-js", "@/lib/supabase/*", "**/lib/supabase/*"],
        message: "Import chain is one-way: components -> src/lib/db/* -> src/lib/supabase/*.",
      }],
    }],
  },
},
// admin.ts is the sanctioned exception, pinned to exactly one importer:
{
  files: ["src/**/*.{ts,tsx}"],
  ignores: ["src/app/api/keep-alive/route.ts"],
  rules: {
    "no-restricted-imports": ["error", {
      paths: [{ name: "@/lib/supabase/admin", message: "admin.ts is imported by exactly one route." }],
    }],
  },
},
```

### WR-03: `globals.css` ships the theming CLAUDE.md names as the cause of silent chart failure

**File:** `src/app/globals.css:3-26`, `src/app/layout.tsx:22-25`
**Issue:** The stylesheet is create-next-app's untouched default and contradicts the
theming contract on four points CLAUDE.md marks load-bearing:

- **No `@custom-variant dark (&:is(.dark *))`.** Dark mode is keyed to
  `@media (prefers-color-scheme: dark)` at line 15, so every `dark:` utility in `page.tsx`
  responds to the OS only and is inert against a `.dark` class. CLAUDE.md § UI: "shadcn's
  chart emits `.dark [data-chart=…]` rules" — this is precisely the configuration it warns
  makes "every chart silently keep light-mode colours in dark mode."
- **Colours are hex (`#ffffff`, `#171717`, `#0a0a0a`, `#ededed`), not oklch** as the Stack
  table requires.
- **No `--chart-1..5` tokens** for light or dark (Phase 2 note; Phase 8 depends on them).
- **`<html>` lacks `suppressHydrationWarning`**, which `next-themes` with
  `attribute="class"` requires — without it, Phase 2 criterion 1 ("no flash of a light
  screen before hydration") produces a hydration-mismatch warning on every load.

A further trap once Phase 2 lands: the `@media` block at line 15 mutates `:root`, so after
`.dark` is introduced the media query still fires and OS-dark will override an explicit
light theme override. The media block must be deleted, not supplemented.

**Fix:** Replace lines 3-26 with the class-keyed form before Phase 2's theme work:
```css
@import "tailwindcss";
@custom-variant dark (&:is(.dark *));

:root { --background: oklch(1 0 0); --foreground: oklch(0.145 0 0); /* + --chart-1..5 */ }
.dark { --background: oklch(0.145 0 0); --foreground: oklch(0.985 0 0); /* + --chart-1..5 */ }

@theme inline { --color-background: var(--background); --color-foreground: var(--foreground); }
```
and add `suppressHydrationWarning` to `<html>` in `layout.tsx:22`.

### WR-04: `body { font-family: Arial }` overrides both Google fonts the layout loads

**File:** `src/app/globals.css:25`, `src/app/layout.tsx:5-13`
**Issue:** `layout.tsx` fetches Geist and Geist Mono at build time and exposes them as
`--font-geist-sans` / `--font-geist-mono`, which `globals.css:11-12` maps to Tailwind's
`--font-sans` / `--font-mono`. Line 25 then sets `font-family: Arial, Helvetica, sans-serif`
directly on `body`, which wins for every element that does not carry an explicit `font-sans`
utility. The result is Arial everywhere except the one `<main>` wrapper in `page.tsx:5`
that happens to set `font-sans` — while still paying the build-time Google Fonts fetch and
shipping two self-hosted font files. The two declarations are each defensible in isolation
and contradictory together.

**Fix:** Delete the `font-family` declaration from the `body` rule in `globals.css` and let
`font-sans` (fed by `--font-geist-sans`) apply, or drop the `Geist`/`Geist_Mono` imports
from `layout.tsx` if system fonts are actually wanted. Pick one.

### WR-05: `noUncheckedIndexedAccess` is off in a project whose stated #1 risk is dates

**File:** `tsconfig.json:7`
**Issue:** `strict: true` does **not** include `noUncheckedIndexedAccess`. CLAUDE.md's
stated bet is that `strict: true` "turns misuse into a compile error" for the date layer —
but Phase 2's `week.ts` and Phase 5's week screen both centre on a 7-element array of days,
and without this flag `days[7]` and `days[i]` both type as the element type rather than
`T | undefined`. Reading one day past the end of a week is the single most likely off-by-one
in this codebase and it will compile clean.

This must be turned on *before* Phase 2's `week.ts` exists, not after — retrofitting it
across a written date module is strictly more work than starting with it.

**Fix:** Add to `compilerOptions`:
```jsonc
"noUncheckedIndexedAccess": true,
"noFallthroughCasesInSwitch": true,
"noImplicitOverride": true
```
and run `npm run build && npm run typecheck` to confirm the current tree is clean (it has no
indexed access, so it should be).

### WR-06: Migration 0001 is not idempotent and has no entry in the remote migration ledger

**File:** `supabase/migrations/0001_keep_alive.sql:1-5`
**Issue:** Combining the file's non-idempotent `create table public.keep_alive` with
01-04-SUMMARY deviation 2 ("applied via the Management API, not `supabase db push`...
the project is not CLI-linked") produces a failure the summary does not call out: the
remote `supabase_migrations.schema_migrations` table has **no row for 0001**, because that
ledger is written by the CLI, not by the Management API query endpoint. The first
`supabase db push` after linking will therefore replay `0001_keep_alive.sql`, hit
`42P07 relation "keep_alive" already exists`, and abort the transaction — taking any
`0002_*` migration queued behind it down with it. This lands on whoever runs the `db:types`
/ linking work, which is Phase 2 or Phase 4.

**Fix:** Make the migration replayable, then backfill the ledger so push starts from a
truthful baseline.

```sql
create table if not exists public.keep_alive (
  id smallint primary key default 1,
  pinged_at timestamptz not null default now(),
  constraint keep_alive_single_row check (id = 1)
);

alter table public.keep_alive enable row level security;   -- idempotent as written
revoke all on public.keep_alive from anon, authenticated;   -- idempotent as written
grant select, insert, update on public.keep_alive to service_role;  -- idempotent as written
```
After `supabase link`, insert the 0001 row into `supabase_migrations.schema_migrations`
(or run `supabase migration repair --status applied 0001`) before the first push.

### WR-07: `admin.ts` outsources its fail-closed behaviour to a third-party constructor

**File:** `src/lib/supabase/admin.ts:6-7`, referenced by `src/app/api/keep-alive/route.ts:36-38`
**Issue:** The two non-null assertions erase `string | undefined` at compile time and leave
nothing at runtime. The route's comment then asserts a runtime contract —
"`createAdminClient()` throws outright when NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SECRET_KEY
are unset" — that this module does not implement. It happens to be true, and I verified it
rather than assuming: `supabase-js` throws at `dist/index.mjs:515`
(`if (!trimmedUrl) throw new Error("supabaseUrl is required.")`) and `:760`
(`if (!supabaseKey) throw new Error("supabaseKey is required.")`). But `@supabase/supabase-js`
is pinned with a caret (`^2.121.0`), so that behaviour can change under a minor bump without
any signal here. If validation ever becomes lazy, a misconfigured deploy constructs a client
against `undefined/rest/v1/keep_alive`, the `catch` absorbs it, and the route reports
`{"ok":false}` with no log line (see WR-01) — a configuration error presenting identically
to a database error.

No security impact: the failure direction is closed either way. This is a robustness and
diagnosability defect.

**Fix:**
```ts
import "server-only";
import { createClient } from "@supabase/supabase-js";

export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY; // sb_secret_... — NEVER NEXT_PUBLIC_
  if (!url) throw new Error("NEXT_PUBLIC_SUPABASE_URL is not set");
  if (!secretKey) throw new Error("SUPABASE_SECRET_KEY is not set");

  return createClient(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}
```
(Error messages name the variable, never the value.)

### WR-08: Production metadata still says "Create Next App" / "Generated by create next app"

**File:** `src/app/layout.tsx:15-18`
**Issue:** The live public HTTPS URL that Phase 1 exists to produce serves
`<title>Create Next App</title>` and
`<meta name="description" content="Generated by create next app">`. The template *body* in
`page.tsx` is deliberate ("the public half of criterion 1" per 01-02-SUMMARY) and I am not
flagging it — the metadata is different in kind, because it is what search engines index
and what a shared link previews as, starting now rather than at Phase 10. For a project
whose charter is "real product first, portfolio piece second," this is the one scaffold
artifact with an external audience.

**Fix:**
```ts
export const metadata: Metadata = {
  title: "MacroWeek",
  description: "Weekly macro targets, training and rest days, logged honestly.",
};
```

### WR-09: `engines.node` and `.nvmrc` both under-specify the stated 24.15 floor

**File:** `package.json:5-7` (and `.nvmrc`)
**Issue:** CLAUDE.md § Stack pins Node as "**24.x, floor 24.15**". `package.json` declares
`"node": "24.x"`, which satisfies 24.0.0, and `.nvmrc` contains bare `24`. Neither artifact
encodes the floor, so nothing rejects a sub-24.15 resolution — and Phase 2 criterion 5's
planned CI gate ("`engines.node` disagreeing with `.nvmrc`") compares the two under-specified
values against each other and passes. Production currently runs v24.24.0, so there is no
live exposure; the defect is that the floor exists only in prose.

**Fix:**
```jsonc
"engines": { "node": ">=24.15.0 <25" }
```
and set `.nvmrc` to a concrete `24.15.0`-or-later version, so the Phase 2 gate compares two
values that actually carry the constraint.

## Info

### IN-01: `grant select` is surplus — the migration comment overstates its own minimality

**File:** `supabase/migrations/0001_keep_alive.sql:22-23`
**Issue:** The comment claims "Narrowest grant that supports the upsert: no delete," but
`select` is also unnecessary. `postgrest-js` only appends `Prefer: return=representation`
inside `.select()` (`dist/index.mjs:764`), and `route.ts:43-45` never calls it — so
PostgREST runs with `return=minimal` and reads nothing back. Postgres requires SELECT for
`ON CONFLICT DO UPDATE` only on columns read in the update expressions or condition, and the
generated `SET pinged_at = excluded.pinged_at` reads only `excluded`. The grant is correct
and harmless; the comment is inaccurate, which is what matters, because a future reader will
treat it as the least-privilege reference.
**Fix:** Either drop `select` from the grant and verify the upsert still returns 201, or
amend the comment to say `select` is retained deliberately for diagnostic reads.

### IN-02: Bearer scheme compared case-sensitively

**File:** `src/app/api/keep-alive/route.ts:15`
**Issue:** RFC 7235 defines the auth-scheme token as case-insensitive, but
`Buffer.from("Bearer ${secret}")` makes `bearer <secret>` fail. Vercel Cron sends `Bearer`
exactly, so this is correct today and the failure direction is closed. Worth knowing if a
non-Vercel caller (an external uptime prober, a manual `curl`) is ever added.
**Fix:** No change needed. If broadened later, split the scheme off and compare it
case-insensitively while keeping `timingSafeEqual` on the token alone.

### IN-03: A stray newline in `CRON_SECRET` produces a permanent, undiagnosable 401

**File:** `src/app/api/keep-alive/route.ts:26-29`
**Issue:** Incoming header values are OWS-stripped by HTTP parsing, but environment
variables are not. A trailing `\n` or space on the Vercel dashboard value (easy when pasting
64 hex chars) makes `expected` one byte longer than any legitimate `received`, so every
cron run 401s forever with no log line distinguishing it from an attack.
**Fix:** `const cronSecret = process.env.CRON_SECRET?.trim();` — trim the secret only, never
the received header.

### IN-04: Migration does not revoke from the `PUBLIC` pseudo-role

**File:** `supabase/migrations/0001_keep_alive.sql:13`
**Issue:** `revoke all ... from anon, authenticated` covers Supabase's default privileges,
and Postgres grants no table privileges to `PUBLIC` on `CREATE TABLE`, so there is no hole
today. Defense-in-depth against any future `ALTER DEFAULT PRIVILEGES ... GRANT ... TO PUBLIC`
in the project.
**Fix:** `revoke all on public.keep_alive from public, anon, authenticated;`

### IN-05: RLS-enabled-with-zero-policies may surface as a Supabase advisor finding

**File:** `supabase/migrations/0001_keep_alive.sql:7-11`
**Issue:** The zero-policy design is deliberate and correct. Supabase's Security Advisor
reports `rls_enabled_no_policy` as an INFO-level finding, which collides with Phase 10
criterion 1's "zero findings." Decide now whether to accept it as a documented exception or
add an explicit deny-all policy (`create policy "deny all" on public.keep_alive for all to
authenticated, anon using (false)`), rather than discovering the conflict at Phase 10.

### IN-06: No PostCSS config — Tailwind is wired through Turbopack only

**File:** `next.config.ts:5-12`
**Issue:** There is no `postcss.config.*` in the repo; Tailwind v4 is applied solely by the
`@tailwindcss/turbopack` loader rule. Two downstream consequences: any `next build --webpack`
produces a completely unstyled build (Phase 9's note explicitly contemplates `@serwist/next`
forcing `--webpack` before rejecting it), and a Vitest component test that imports
`globals.css` gets raw `@import "tailwindcss"` with no transform. Neither is wrong today.
**Fix:** None required now. Record it as a constraint so Phase 2's first component test and
Phase 9's PWA decision do not rediscover it.

### IN-07: Four devDependencies are installed but referenced nowhere

**File:** `package.json:36,38,39,43`
**Issue:** `prettier`, `prettier-plugin-tailwindcss`, and `eslint-config-prettier` are
installed with no `.prettierrc`, no `prettier.config.*`, no `prettier` key in `package.json`,
and no `format` script — so `prettier-plugin-tailwindcss` (class sorting) is entirely inert.
`typescript-eslint` is installed but never imported by `eslint.config.mjs` (`eslint-config-next`
brings its own). `@testing-library/*` and `jsdom` being unused is expected until Phase 2.
**Fix:** Add a minimal `.prettierrc` (`{"plugins":["prettier-plugin-tailwindcss"]}`), a
`format` script, and append `eslintConfigPrettier` to the ESLint array — or remove the three
Prettier packages. Either resolves it; the current half-state does nothing.

### IN-08: `vitest.config.ts` applies `jsdom` globally and sets no `include`

**File:** `vitest.config.ts:9-11`
**Issue:** Phase 2's first suite is the `week.ts` timezone matrix — pure, zero-dependency
logic that wants `environment: "node"`, not a jsdom document per file. With no `include`,
`exclude`, or `environmentMatchGlobs`, that suite will run inside jsdom. Also `globals` is
unset, so every spec must import `describe`/`it`/`expect` explicitly — fine, but worth
deciding deliberately rather than by omission.
**Fix:** Before Phase 2:
```ts
test: {
  environment: "node",
  include: ["src/**/*.{test,spec}.{ts,tsx}"],
  environmentMatchGlobs: [["src/**/*.tsx", "jsdom"]],
}
```

### IN-09: tsconfig scaffold defaults carried through unexamined

**File:** `tsconfig.json:3,5,6,25-32`
**Issue:** `target: "ES2017"` is conservative for a Node-24/modern-browser-only app;
`allowJs: true` widens the surface with zero JS in the tree; `skipLibCheck: true` is what
keeps the known `tsconfck`-declares-`typescript@^5` peer complaint invisible to `tsc`. The
`include` array covers `**/*.mts` but not `**/*.mjs`, so `eslint.config.mjs` is never
typechecked despite `allowJs`.
**Fix:** Low priority. Consider `"target": "ES2022"` and dropping `allowJs` while the tree
is still this small.

### IN-10: `admin.ts` has no `Database` generic, so `.from("keep_alive")` is untyped

**File:** `src/lib/supabase/admin.ts:5`, `package.json:16`
**Issue:** `createClient()` without a generic types every table as `any`, so
`route.ts:43-45` would accept `.from("keep_alives")` or `{ pingd_at: ... }` and fail only at
runtime. `src/lib/database.types.ts` does not exist and the `db:types` script cannot run
until the project is CLI-linked (01-04 deviation 2), so this is correctly deferred rather
than missed.
**Fix:** After linking, run `npm run db:types` and add
`createClient<Database>(url, secretKey, …)`. Pair this with WR-06's ledger repair, since
both are unblocked by the same `supabase link`.

### IN-11: `new Date().toISOString()` in a repo that bans date-derived calendar days

**File:** `src/app/api/keep-alive/route.ts:45`
**Issue:** This is a legitimate use — `pinged_at` is a `timestamptz` instant, not a calendar
day, and supplying it explicitly is genuinely necessary because the column's `default now()`
does not fire on the `ON CONFLICT DO UPDATE` path. It is also the only `new Date()` in `src/`
and does not violate any CLAUDE.md rule. Flagging it only because it is the first instance
of the pattern the date rules exist to suppress, in a file a Phase 5 author will read for
reference, and because it sources the timestamp from the serverless host clock rather than
Postgres's.
**Fix:** Add a one-line comment pinning down why it is permissible here:
```ts
// timestamptz instant, not a calendar day — `default now()` does not fire on
// ON CONFLICT DO UPDATE, so the value must be supplied. NOT a pattern for dated rows.
```

---

_Reviewed: 2026-12-30T17:30:38Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
