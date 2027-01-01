# Phase 2: Foundations and gates - Research

**Researched:** 2027-01-01
**Domain:** release gating, database test harness, component layer, theme, date and static gates
**Confidence:** HIGH on tooling behaviour, MEDIUM on release blocking until proven live

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

### Colour and mood

- **D-01: Orange is the accent.** Used for the primary button and for marking training days. Rest
  days are neutral grey, never a second colour that could read as worse.
- **D-02: Errors and destructive actions are a clear red**, visibly distinct from the orange in both
  modes. Do not use orange or amber to mean "warning".
- **D-03: Dark mode is near-black, not pure black.** Cards sit slightly lighter than the background,
  so they separate without relying on borders.
- **D-04: Greys lean slightly warm** in both modes: backgrounds, borders and secondary text. The tint
  should be barely visible. This departs from the library's `neutral` base colour.
- **D-05: One chart colour per topic.** Sleep, cardio and bodyweight each keep one colour everywhere,
  distinguishable for colour-blind readers and in both modes. Orange stays reserved for training.
  Only the `--chart-1..5` tokens are defined in this phase. Cardio split by label (TREND-02, Phase 8)
  should use shades of the cardio colour.

Colours the user saw and approved in the mockup. Convert to oklch. Small adjustments are fine if
contrast stays at or above 4.5:1.

| Role | Dark | Light | Contrast (dark / light) |
|---|---|---|---|
| Primary button, text on it | `#fb923c`, `#431407` | `#c2410c`, `#ffffff` | 6.9 / 5.2 |
| Training tag background, text | `#3b1d0c`, `#fdba74` | `#ffedd5`, `#9a3412` | 9.1 / 6.4 |
| Background, text | `#171412`, `#f7f3ef` | near-white and near-black, warm | 16.6 / — |
| Card, secondary text on it | `#211d1a`, `#a8a099` | warm equivalents | 6.5 / — |

The light-mode greys were shown without the warm tint, so they still need choosing.

### Type and density

- **D-06: Geist**, already loaded in `src/app/layout.tsx`. No second typeface.
- **D-07: Big numbers, quiet labels.** Numbers are large and semibold. Labels and units are small and
  grey. Use tabular figures wherever numbers line up. All seven days must still fit on one phone
  screen in Phase 5 (WEEK-06), so labels stay small.
- **D-08: Medium corners**, about 10px on controls and 14px on cards. The library default
  (`--radius: 0.625rem`) already gives this, so keep it.
- **D-09: 48px for the primary button and text fields, 44px for everything else.** 44px is the floor
  for every interactive control. This supersedes the `Input h-11` (44px) figure in `CLAUDE.md` and the
  research notes; update that line in `CLAUDE.md`. Inputs keep `text-base md:text-sm`, because the 16px
  mobile size is what stops iOS zooming.

### Live site and release checks

The user left these areas to Claude, then approved both calls.

- **D-10: Replace the Next.js starter page** with a simple MacroWeek page in the new theme.
  Keep it honest: no feature claims for things that do not exist yet.
- **D-11: Add a component test page**, deployed but not linked from anywhere and marked `noindex`.
  It shows every installed control in every state, so touch sizes can be measured automatically and
  text-field zoom can be checked on a real iPhone (criterion 4). It moves behind sign-in in Phase 3.
- **D-12: A failed check blocks the release.** Broken code must not reach the production URL. The user
  still pushes straight to `main` with no pull requests, and accepts a few minutes' delay.
  The mechanism is open, but it must work on Vercel's free plan and must be shown to block.

### Claude's Discretion

- How D-12 is implemented, and how CI jobs are split.
- How the broken-policy proof (criterion 3) is run. Keep the broken policy off `main` and link the
  failing and passing runs in the plan summary.
- Route name and layout of the test page, and the wording of the public page.
- Exact oklch values, chart hues, and light-mode greys, within D-01 to D-05.
- Icons and motion: library defaults. Respect reduced-motion settings.

### Deferred Ideas (OUT OF SCOPE)

None. The discussion stayed within phase scope.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| APP-02 | The app follows the OS light/dark setting, with no flash of the wrong theme on load | next-themes pre-hydration proof (Q4), `viewport.colorScheme`, UI-SPEC tokens |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

- Next 16.5.3, TypeScript 6.0.3 pinned, Tailwind 4.3.5 with no `tailwind.config.*`, oklch tokens, shadcn on Base UI, `cn` package.
- `engines.node` pins Vercel's Node (floor 24.15). Vercel does not read `.nvmrc`; CI must check the two agree.
- Calendar days are branded `IsoDate`, never `Date`. Never `toISOString().slice(0,10)`. Week math only in `src/lib/domain/week.ts`, pure, no dependencies, no `date-fns`.
- Import chain: components -> `src/lib/db/*` -> `src/lib/supabase/*`. `admin.ts` has exactly one importer.
- RLS first line of every table block, `to authenticated`, `(select auth.uid())`, `with check` on insert and update.
- `next-themes` with `attribute="class"`; no component reads the theme in JavaScript; keep `text-base md:text-sm`; never `<input type="number">`.
- Playwright is required. Drop `--passWithNoTests` / `--pass-with-no-tests` and update the Commands table.
- Do not run `gsd-sdk query generate-claude-md`. Edit only through a GSD workflow.
- `CLAUDE.md` § UI "Touch targets" line must be replaced with the UI-SPEC text.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary | Rationale |
|---|---|---|---|
| Theme | Browser (inline script) | SSR (`viewport`, `suppressHydrationWarning`) | Only the browser knows the OS setting |
| Component sizes and tokens | Browser (CSS) | none | `src/components/ui`, `globals.css` |
| Week module | Shared pure TS | none | No runtime tier; runs identically anywhere |
| RLS and grants | Database | none | Tested by pgTAP on a local stack |
| Public and test pages | SSR / static | Client (test page controls) | `/dev/components/page.tsx` must be a Server Component to export `metadata`; controls go in a `"use client"` child |
| Release gate | CI (GitHub Actions) | Vercel promotion | Vercel builds; Actions decides |

## Summary

Use **Vercel Deployment Checks** fed by one GitHub Actions job. Vercel keeps building on every push to `main` but does not assign the production domain until that job is green. No token or secret is needed, and the existing git integration, cron and uptime workflow stay as they are. Read-only API calls confirm the project is on Hobby, has auto-assign on, has zero checks today, and that the checks endpoint answers. The one thing only a live test can settle is that the hold applies to `macroweek-mu.vercel.app`.

Three findings change how tasks must be written. (1) `shadcn init` needs `-p nova` or it stops at a prompt, and it leaves a self-referential `--font-sans` and **rewrites 178 lockfile URLs to the local mirror host** on this machine. (2) The local Supabase stack grants Data API roles full DML on new tables unless `auto_expose_new_tables` is `false`; left unset, pgTAP would pass where production returns 42501. (3) Reassigning `process.env.TZ` is silently ignored in Vitest's `threads` pool, and reduced-motion emulation alone does not stop the size check measuring a dialog mid-zoom.

**Primary recommendation:** Order the work as: CI skeleton with the `gate` job, then the Deployment Check (user step), then prove it blocks, then add each feature slice with its gate.

## Standard Stack

The stack is settled in `.planning/research/SUMMARY.md` § Version Pin Table and the UI-SPEC. Only deltas are listed here. [VERIFIED: hands-on in a scratch copy, npm registry]

| Package | Resolved | Arrives from | Note |
|---|---|---|---|
| `shadcn` | 4.24.1 | `init` (as a dependency) | Move to `devDependencies`; it is only imported by `globals.css` at build time |
| `@base-ui/react` | 1.10.0 | `init` | |
| `class-variance-authority` | 0.7.1 | `init` | Not in the pin table |
| `cn` | 0.5.2 | `init` | |
| `tw-animate-css` | 1.5.0 | `init` | |
| `lucide-react` | 1.96.0 | `init` | Pin table says 1.95.0 |
| `next-themes` | 0.4.6 | `add sonner` | Do not install separately |
| `sonner` | 2.0.8 | `add sonner` | |
| `react-day-picker` | 10.0.3 | `add calendar` | |
| `date-fns` | 4.4.0 | `add calendar` | Not for week math |
| `supabase` | 3.8.0 | already in lockfile | STACK.md's 3.7.0 is out of date |
| `semver` | 7.8.6 | add as devDependency | For the engines gate; the hoisted copy is 6.x and has no `subset` |

`react-hook-form`, `zod` and `@hookform/resolvers` are not needed by any Phase 2 criterion. Leave them for the phase with the first real form. [ASSUMED]

## Package Legitimacy Audit

`slopcheck` was **not run**: the harness permission classifier blocked installing it. Per protocol every package is tagged `[ASSUMED]`. Registry metadata showed no `postinstall` script on any of them. [VERIFIED: npm view]

| Package | Registry | Source repo in registry | slopcheck | Disposition |
|---|---|---|---|---|
| shadcn, cn | npm | shadcn-ui | not run | [ASSUMED], named in the approved UI-SPEC / written by the official CLI |
| @base-ui/react | npm | mui/base-ui | not run | [ASSUMED] |
| next-themes, sonner, react-day-picker, lucide-react | npm | public GitHub repos | not run | [ASSUMED] |
| class-variance-authority, tw-animate-css, date-fns, semver | npm | none returned for the first three (semver not checked) | not run | [ASSUMED], all long-established |

All except `semver` are written into `package.json` by the official shadcn CLI. A human checkpoint per package is not worth a solo developer's time; one review of the `package.json` diff covers it.

---

## Q1. Release blocking (D-12)

### Options

| Option | Blocks on | Secrets | Verdict |
|---|---|---|---|
| **A. Deployment Checks (GitHub check run)** | Everything Actions runs, including Playwright and pgTAP | none | **Use** |
| B. Checks in the Vercel build command | lint, typecheck, Vitest, static gates only | none | Cannot satisfy D-12 for Playwright or pgTAP |
| C. `git.deploymentEnabled: false` + `vercel deploy --prod` from Actions | Everything | `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` | **Fallback** |
| D. Ignored Build Step | Only what has finished when Vercel starts; needs polling the GitHub API inside the build | maybe a token | Reject: race-prone |

### Evidence for A

- "Deployment Checks are available for all projects connected to GitHub repositories" [CITED: vercel.com/changelog/block-vercel-deployment-promotions-with-github-actions, 2025-10-09]. The docs page names no plan restriction [CITED: vercel.com/docs/deployment-checks, updated 2026-12-08]. No source says "Hobby" in words. MEDIUM-HIGH.
- With checks configured, production deployments are created but not assigned to production domains until all pass. "Force Promote" bypasses. [CITED: same docs page]
- This project: plan `hobby`, `autoAssignCustomDomains: true`, checks list empty, `GET /v2/projects/{id}/checks` succeeds. [VERIFIED: vercel api, read-only]
- `macroweek-mu.vercel.app` is a listed project domain and returns 200, while the other two production aliases return 302 under protection `all_except_custom_domains`. So Vercel treats it as a custom production domain. [VERIFIED: api + curl; that the hold applies to it is an inference until proven]

### How to build it

1. `.github/workflows/ci.yml`: `on: push` (all branches) and `workflow_dispatch`. No `pull_request` trigger.
2. Jobs `static`, `db`, `e2e`, then an aggregator named **`gate`**. Require only `gate`, so splitting or renaming other jobs never touches Vercel. The existing uptime job is already called `check`; do not reuse that name (GitHub collides same-named check runs). [CITED: deployment-checks § Limitations]

```yaml
  gate:
    if: ${{ always() }}          # a skipped job must never look like a pass
    needs: [static, db, e2e]
    runs-on: ubuntu-latest
    steps:
      - run: test "${{ contains(needs.*.result, 'failure') || contains(needs.*.result, 'cancelled') || contains(needs.*.result, 'skipped') }}" = "false"
```

3. After `gate` has run once on `main`, add the check. Dashboard: Project -> Settings -> Build and Deployment -> Deployment Checks -> Add -> GitHub -> `gate`. The CLI can also do it (`vercel project checks add --check-name gate --requires none --blocks deployment-alias --targets production --source '{"kind":"git-provider","provider":"github","externalCheckName":"gate"}' --timeout 1800`) [VERIFIED: `--help` and OpenAPI schema; not executed]. It changes a Vercel setting, so make it a `checkpoint:human-action`. The API default `timeout` is 300 s and its effect on a git-provider check is undocumented; see Open Questions.
4. Concurrency: `cancel-in-progress: ${{ github.ref != 'refs/heads/main' }}`.

| Check | `static` | `db` | `e2e` | Vercel build |
|---|---|---|---|---|
| lockfile URL, source gates, lint, typecheck, Vitest x3 TZ | yes | | | (typecheck runs inside `next build` anyway) |
| pgTAP | | yes | | no (needs Docker) |
| Playwright | | | yes | no |

CI needs **zero secrets**: `next build` succeeded in a copy with no `.env.local`. [VERIFIED: scratch build] Standard runners are free on public repositories [CITED: docs.github.com, GitHub Actions billing].

### Proving it blocks

This is the one proof that needs a deliberately failing commit on `main`.

1. One commit that adds a visible marker to the public page **and** a failing unit test. Harmless if the gate fails open.
2. Push. Expect: Actions red; Vercel deployment built; `curl -s https://macroweek-mu.vercel.app` does **not** contain the marker, checked after Vercel shows the build Ready (a check before that proves nothing). Record `npx vercel api "/v6/deployments?projectId=...&limit=1"`: `readySubstate` should be `STAGED`.
3. `git revert`, push. Expect green, then the domain updates. Link both runs.

**If the marker appears (the hold does not cover the `.vercel.app` domain):** switch to option C: `"git": {"deploymentEnabled": false}` in `vercel.json` [CITED: vercel.com/docs/project-configuration/git-configuration] and a `deploy` job with `needs: gate`, `if: github.ref == 'refs/heads/main'`. The user must create the token and add the three secrets. Nothing is built when red, so there is no ambiguity.

### Effects and rollback

- **Cron:** scheduled runs stay on the current production deployment until promotion, so a held build takes no cron traffic [CITED: vercel.com/docs/deployments/promoting-a-deployment]. A `vercel.json` cron change takes effect only when promoted. One run can be missed or repeated at the moment of promotion [CITED: manage-cron-jobs].
- **Uptime workflow:** unchanged. It probes whatever is live. It cannot tell that a release is stuck.
- **Normal rollback:** `git revert` and push; it goes through the gate.
- **Emergency rollback:** Instant Rollback. On Hobby, only the immediately previous deployment. **It turns off auto-assign of production domains**, so later green pushes do not go live until you undo it by promoting a deployment (`vercel promote <url>` or dashboard). [CITED: vercel.com/docs/instant-rollback] Put this in the phase notes.
- Deployments are retained 30 days, 10 kept. [VERIFIED: project settings]
- A held deployment also stays held if the workflow never runs (`[skip ci]`, Actions outage). Fail-closed; Force Promote is the escape hatch. [ASSUMED]

---

## Q2. pgTAP without touching the live project

### Established facts

- **`0001_keep_alive.sql` is accepted.** The CLI's migration filter is `^([0-9]+)_(.*)\.sql$`. [VERIFIED: supabase/cli v3.8.0 source, `migration-list.ts`]
- **`supabase db start` then `supabase test db` is enough.** This is the official CI sequence [CITED: supabase.com/docs/guides/deployment/ci/testing]. Neither needs `link` or a login. Never pass `--remote` to `test db`.
- **Test location:** `supabase/tests/database/*.test.sql`. Default path is `supabase/tests`, run recursively by `pg_prove`. The CLI enables pgTAP itself, and reports "no tests found" as an error. [VERIFIED: v3.8.0 source]
- **Config file:** CLI 3.8.0 `supabase init` writes `supabase/config.jsonc` (not `config.toml`), plus `README.md` and `.temp/`. It does not link. [VERIFIED: scratch run]
- **Default privileges differ unless configured.** Unset `api.auto_expose_new_tables` means `true` locally. With `false` the CLI runs `alter default privileges ... revoke select, insert, update, delete on tables from anon, authenticated, service_role` (and sequences, functions) [VERIFIED: v3.8.0 `db-setup.ts`]. Hosted projects have enforced the revoked default since 2026-10-30 [CITED: supabase.com/changelog/45329]. This matches what Phase 1 saw on the live table (`service_role` had only `Dxtm`).

**Required config:**

```jsonc
// supabase/config.jsonc: keep the init output, change these
"project_id": "macroweek",
"api": { "auto_expose_new_tables": false },
"db":  { "major_version": 17 }
```

Disabling `studio`, `realtime`, `storage` should shorten CI startup. [ASSUMED]

The overlay runs only when the database volume is first created. Locally, after changing config, run `npx supabase stop --no-backup` first. [ASSUMED from source structure]

### CI job

```yaml
  db:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with: { persist-credentials: false }
      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with: { node-version-file: .nvmrc, cache: npm }
      - run: npm ci
      - run: npx supabase db start
      - run: npx supabase test db
```

The CLI version comes from the lockfile, so no `supabase/setup-cli` action is needed. Expected run time about 2 to 4 minutes, mostly image pulls. [ASSUMED, not measured]

### What to test, given keep_alive has RLS and zero policies

A policy added to `keep_alive` changes nothing observable for `anon`/`authenticated`, because they have no table grant. So use two files and no new migration:

1. `keep_alive.test.sql`: the real migrated table. RLS on, no policies, exact privileges per runtime role, behaviour under `set local role`.
2. `rls_harness.test.sql`: a fixture table created inside the transaction with the canonical owner policy every Phase 4 table will copy. Rolled back, never pushed. This is where a **pure policy break** shows.

These SQL sketches were **not executed** (no running Docker). [ASSUMED]

```sql
-- supabase/tests/database/keep_alive.test.sql
begin;
select plan(8);

select ok((select relrowsecurity from pg_class where oid = 'public.keep_alive'::regclass), 'RLS on');
select policies_are('public', 'keep_alive', array[]::name[], 'no policies');
select ok(not has_table_privilege('service_role', 'public.keep_alive', 'delete'), 'no delete grant');

set local role anon;
select throws_ok('select * from public.keep_alive', '42501', null, 'anon cannot read');
set local role authenticated;
select throws_ok('select * from public.keep_alive', '42501', null, 'authenticated cannot read');
select throws_ok('insert into public.keep_alive (id) values (1)', '42501', null, 'authenticated cannot write');

set local role service_role;
select lives_ok($$insert into public.keep_alive (id, pinged_at) values (1, now())
  on conflict (id) do update set pinged_at = excluded.pinged_at$$, 'service_role can upsert');
select throws_ok('delete from public.keep_alive', '42501', null, 'service_role cannot delete');

reset role;
select * from finish();
rollback;
```

```sql
-- supabase/tests/database/rls_harness.test.sql
begin;
select plan(4);

create table public.rls_probe (
  id int primary key,
  user_id uuid not null default auth.uid()
);
alter table public.rls_probe enable row level security;
create policy own_rows on public.rls_probe for all to authenticated
  using ((select auth.uid()) = user_id)        -- the proof changes this to (true)
  with check ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.rls_probe to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.rls_probe (id) values (1);
select isnt_empty('select 1 from public.rls_probe', 'owner sees own row');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is_empty('select 1 from public.rls_probe', 'other user sees nothing');
select is_empty('update public.rls_probe set id = 2 returning id', 'other user updates nothing');
select throws_ok($$insert into public.rls_probe (id, user_id)
  values (3, '00000000-0000-0000-0000-00000000000a')$$, '42501', null, 'cannot forge owner');

reset role;
select * from finish();
rollback;
```

### Criterion 3 proof, broken policy kept off `main`

1. Branch `proof/broken-policy`. Change the fixture's `using` clause to `(true)`. Push. `ci.yml` runs on the branch: `db` and `gate` red.
2. Optionally also break the real object on the same branch: append `grant select on public.keep_alive to authenticated; create policy oops on public.keep_alive for select to authenticated using (true);` to the migration. Safe because that file is never pushed to the live project from CI.
3. `git revert` on the branch, push, green. Record both run URLs, then delete the branch. Actions logs expire (90 days by default) [ASSUMED], so also paste the failing assertion lines into the summary.

The branch push creates a Vercel preview, which is auth-protected and never touches the production domain.

---

## Q3. `shadcn init` against this repo

All verified in a scratch copy of `HEAD` with shadcn 4.24.1. [VERIFIED: hands-on]

**Command:** `npx shadcn@4.24.1 init --template next --base base -p nova`. Without `-p` it waits at an interactive "Which preset" prompt even though `-y` defaults true.

Init found Next.js, Tailwind v4 (through the Turbopack rule, no PostCSS needed) and `src/app/globals.css`. It writes `components.json` (css path correct, `config: ""`), `src/components/ui/button.tsx`, `src/lib/utils.ts` (a one-line `export { cn } from "cn"`), and rewrites `globals.css`. `next.config.ts` and `layout.tsx` are untouched. `next build`, `typecheck` and `lint` pass after init plus all adds.

**Add:** all names resolve: `button card field input label textarea select switch radio-group toggle-group tabs dialog sheet drawer popover calendar separator skeleton badge alert sonner spinner empty input-group button-group dropdown-menu` (26), plus `toggle` pulled in automatically. `button.tsx` is reported skipped as identical.

**Fix-ups the plan must include:**

1. **Lockfile (every install on this machine).** After init and add, 178 `resolved` URLs pointed at the local mirror. This rewrite leaves 0, and `npm ci` then succeeds:
   ```bash
   sed -i '' -E 's#"resolved": "https://[^"]*/npm/registry/#"resolved": "https://registry.npmjs.org/#' package-lock.json
   ```
   Do not write the mirror's hostname into any committed file.
2. **`--font-sans: var(--font-sans)`** in `@theme inline` refers to itself. Either name the Geist variable `--font-sans` in `layout.tsx` (tested: computed font is Geist) or map `--font-sans: var(--font-geist-sans)`. Delete the leftover `body { font-family: ... }` block. Remove `--font-mono` and `Geist_Mono`.
3. Delete `--sidebar-*`; replace the neutral `:root`/`.dark` blocks with the UI-SPEC tokens. The starter `prefers-color-scheme` block is removed by init.
4. `sonner.tsx` imports `useTheme` (remove). With it gone, Sonner's default light-theme description and action colours will likely not follow dark mode; override with `!` utilities and check both schemes. [ASSUMED]
5. `DrawerContent` needs `showSwipeHandle` on `Drawer` (default `false`); overlay is `bg-black/10`.
6. Raw generated sizes, confirming the UI-SPEC: input, select, dialog trigger 32px; toast Undo 46.8x24; calendar day and arrows 28x28; dialog close 28; switch 32x18.4; radio 16x16; select item 28.

The roadmap's hands-on check of `calendar`, `select`, `drawer` remains a task. `ISOWeek` rendered `Mo ... Su` in Chromium and WebKit.

---

## Q4. Theme with no flash

[VERIFIED: hands-on, production build, Next 16.5.3 / React 19.3.1 / next-themes 0.4.6, Chromium and WebKit]

- With `attribute="class"` the inline script ran and no console error or warning appeared in the production build, nor in `next dev` on Chromium.
- Known open issues (pacocoursey/next-themes #385, #387, #397) report React's "script tag" dev error when `ThemeProvider` **remounts on the client**. Keep the provider in the root layout only. Do not add a suppression hack unless it actually appears.

**Pre-hydration proof: block the JS chunks.** The inline script is part of the HTML, so it still runs; React never does.

```ts
await page.route(/\/_next\/static\/.*\.js/, (r) => r.abort());
await page.emulateMedia({ colorScheme: "dark" });
await page.goto("/", { waitUntil: "domcontentloaded" });
await expect(page.locator("html")).toHaveClass(/dark/);
// also assert the computed body background is the dark token
```

Make it prove itself once: remove `ThemeProvider` and see it fail.

**Flip without reload** (needs hydration, so no route blocking):

```ts
await page.emulateMedia({ colorScheme: "light" });
await page.goto("/");
await page.waitForLoadState("networkidle");
await page.evaluate(() => ((window as any).__stay = 1));
await page.emulateMedia({ colorScheme: "dark" });
await expect(page.locator("html")).toHaveClass(/dark/);
expect(await page.evaluate(() => (window as any).__stay)).toBe(1); // no reload
```

Also assert `meta[name="color-scheme"]` exists. "No flash on a slow connection" on the real phone stays a manual check.

---

## Q5. Measuring 44px

[VERIFIED: hands-on with Playwright 1.66.1]

- `webServer: { command: "npm run build && npm run start", url: "http://localhost:3000" }`, `testDir: "e2e"`, viewport `{ width: 390, height: 844 }`.
- Engines: **chromium and webkit** (webkit is the closest stand-in for iOS Safari; both gave identical sizes). CI: `npx playwright install --with-deps chromium webkit`. Local download was about 900 MB unpacked for both; a WebKit build matching 1.66.1 is **not installed on this machine** (the cache has an older one), so run that command once locally.
- CI cost: free on a public repo. Estimate 3 to 6 minutes for the `e2e` job, mostly browser install and build. [ASSUMED]

**Measurement rules:**

1. Selector: `button, a[href], input, textarea, [role=switch], [role=radio], [role=combobox], [role=option], [role=menuitem], [role=tab]`.
2. Skip `closest('[aria-hidden="true"]')` and `!checkVisibility()`. Base UI's hidden inputs are `0x0`, `aria-hidden`, `tabindex=-1`. **Do not filter by `tabindex=-1`**: unfocused calendar days have it.
3. When a modal is open the whole background becomes `aria-hidden`, so each overlay pass measures only the overlay. The base pass must run with everything closed.
4. **Wait for animations, not just visibility.** Even with `reducedMotion: "reduce"` and the UI-SPEC's CSS rule, one run read the dialog close button at 26.6 (28 x 0.95). Emulate reduced motion **and**:
   ```ts
   await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"));
   ```
   An infinite spinner is stopped by the reduced-motion rule (`animation-iteration-count: 1`). [this exact call was not run; `Promise.all(el.getAnimations({subtree:true}).map(a => a.finished))` was]
5. Assert a minimum number of measured elements per pass, so a filter or an unopened overlay cannot pass with nothing measured.
6. Open in turn: select, dropdown menu, popover calendar, dialog, sheet, drawer, each toast. Close with Escape and assert it is gone before the next.
7. Prove it once: a 32px button on the test page must turn it red.

---

## Q6. Date gates

[VERIFIED: hands-on, Node 24.24.0, Vitest 5.1.2]

| How TZ is set | Result |
|---|---|
| Shell `TZ=... vitest run` | Reliable |
| `process.env.TZ = ...` or `vi.stubEnv` in `forks` pool (default) | Works |
| Same in `threads` pool | **Silently ignored**; offset never changes, tests still pass |
| Invalid `TZ=Not/AZone` | Silently offset 0 |

Use separate processes:

```json
"test": "TZ=America/Los_Angeles vitest run && TZ=UTC vitest run && TZ=Pacific/Kiritimati vitest run"
```

and make the suite prove the zone took effect:

```ts
const EXPECTED: Record<string, number> = { "America/Los_Angeles": 480, UTC: 0, "Pacific/Kiritimati": -840 };
const tz = process.env.TZ!;
it("runs in a known zone", () => {
  expect(EXPECTED).toHaveProperty([tz]);
  expect(new Date(2027, 0, 6).getTimezoneOffset()).toBe(EXPECTED[tz]);
});
it.each([[0, 30], [23, 30]])("Monday at %i:%i local", (h, m) => {
  const now = new Date(2027, 0, 6, h, m);           // local wall time
  expect(weekStartOf(todayIn(tz, now))).toBe("2027-01-04");
});
```

Give `todayIn` an injectable `now`. Add month, year and DST boundary cases.

**Do not copy `ARCHITECTURE.md` Pattern 2 as written:** its `fmt` uses `toISOString().slice(0, 10)`, which the criterion 5 gate rejects. Format with `getUTCFullYear/getUTCMonth/getUTCDate`.

**Typecheck case** (verified: loosening the parameter to `any` yields `TS2578 Unused '@ts-expect-error'`). `tsconfig.json` already includes all `.ts`, so `npm run typecheck` is the test:

```ts
// src/lib/domain/week.types.test-d.ts (any .ts name works)
// @ts-expect-error a Date is not an IsoDate
weekStartOf(new Date());
// @ts-expect-error a bare string is not an IsoDate
weekStartOf("2027-01-04");
```

Put these inside a never-called function if the file can be executed. Vitest's own typecheck mode is unnecessary.

**Vitest must exclude `e2e/`.** Its default pattern picked up Playwright's `*.spec.ts`. Set `test.include: ["src/**/*.test.{ts,tsx}"]`.

---

## Q7. Static gates

One script, `scripts/check-gates.mjs`, each gate a function over an input so a Vitest test can feed it a bad fixture. The script also fails if it scanned zero files.

| Gate | Implementation | Why not simpler |
|---|---|---|
| `weekStartsOn` | Plain substring over every file in `src/`, comments included | Criterion says "anywhere". No generated component contains it (checked) |
| `.toISOString()` then `slice`/`split` | TypeScript compiler API walk | A regex missed a comment between the calls and an `as string` wrapper; an ESLint selector missed `as string`. The walk caught all six forms tried |
| Supabase client outside `src/lib/db/*` | Existing ESLint rule, plus a script check for `import("...supabase...")`, plus an ESLint Node API test (`lintText` with a fake `src/app/x.tsx`) proving the rule fires | Rule does not see dynamic `import()` |
| `@supabase/auth-helpers-*` | Script: substring over `src/`, `package.json`, `package-lock.json` | In `src/lib/db/**` and `src/lib/supabase/**` the ESLint rule only forbids `admin`, so auth-helpers passes lint there |
| engines vs `.nvmrc` | Below | |
| lockfile `resolved` | Dependency-free, **run before `npm ci`**: every entry with `resolved` starts `https://registry.npmjs.org/`, and the count is over zero | A mirror that serves anonymously would let `npm ci` pass |

Sanctioned Supabase importers stay as the ESLint config has them (`src/lib/db`, `src/lib/supabase`, the keep-alive route).

The AST core (verified):

```js
const unwrap = (n) => ts.isParenthesizedExpression(n) || ts.isAsExpression(n) ||
  ts.isNonNullExpression(n) || ts.isSatisfiesExpression(n) ? unwrap(n.expression) : n;
const name = (n) => ts.isPropertyAccessExpression(n) ? n.name.text
  : ts.isElementAccessExpression(n) && ts.isStringLiteralLike(n.argumentExpression) ? n.argumentExpression.text : undefined;
// hit when:
//   /^(slice|split)$/.test(name(n)) && isCall(unwrap(n.expression)) &&
//   name(unwrap(unwrap(n.expression).expression)) === "toISOString"
```

A value first stored in a variable (`const s = d.toISOString(); s.slice(0,10)`) is not caught by any of these. The branded type and TZ tests cover that; accept it.

### Node floor (WR-09)

- `engines.node`: `"^24.15.0"`. `.nvmrc`: a full version such as `24.24.0` (what production reported in Phase 1).
- Gate: `.nvmrc` matches `^\d+\.\d+\.\d+$`; `semver.satisfies(nvmrc, engines)`; `semver.subset(engines, ">=24.15.0 <25.0.0-0")`; `semver.satisfies(process.version, engines)`.
- Vercel picks the first of its majors (26, 24, 22) whose `x` range **intersects** `engines.node`, then runs its latest minor. `^24.15.0` -> 24.x. **`>=24.15.0` would select 26.x.** [VERIFIED: `@vercel/build-utils` 15.17.0 `node-version.js`; only majors are selectable, CITED: vercel.com/docs/functions/runtimes/node-js/node-js-versions]. The floor is therefore not enforced by Vercel; CI enforces the declaration, and latest 24.x satisfies it.
- The project setting says 26.x; `engines` overrides it (documented above).

---

## Architecture Patterns

### Release flow

```
push -> GitHub ----------------------> Vercel: build production deployment (STAGED)
          |                                         |
          v                                         | holds domain
   Actions: static | db | e2e --> gate (check run) -+--> green: assign macroweek-mu
                                                    \--> red: old deployment stays live; cron stays on it
```

### Suggested layout

```
scripts/check-gates.mjs          e2e/{theme,touch,pages}.spec.ts
playwright.config.ts             supabase/config.jsonc
.github/workflows/ci.yml         supabase/tests/database/*.test.sql
src/lib/domain/week.ts           src/lib/domain/week*.test*.ts
src/components/ui/               src/app/dev/components/{page.tsx,showcase.tsx}
```

### MVP slices

1. CI + `gate` + Deployment Check + blocking proof (with the lockfile, engines and source gates, which are tiny).
2. Theme + public page + theme e2e (APP-02).
3. Components + test page + touch e2e.
4. Week module + TZ matrix + type test; drop `--passWithNoTests`.
5. Supabase config + pgTAP + broken-policy proof.

Slice 1 comes first so every later push is gated. The `db` and `e2e` jobs join `gate.needs` as their slices land; a job with nothing to run must not be added early.

## Don't Hand-Roll

| Problem | Don't build | Use |
|---|---|---|
| Theme script | `localStorage` effect (fails `react-hooks/set-state-in-effect`) | `next-themes` |
| Promotion gating | Polling script in Ignored Build Step | Deployment Checks |
| Auth simulation in pgTAP | Fake `auth.uid()` | `set local role` + `request.jwt.claims` |
| Semver comparison | String splitting | `semver` |
| Finding code patterns | Line-based grep | TypeScript compiler API |

## Common Pitfalls

1. **`supabase link` or `db push`** replays 0001 against an empty ledger (WR-06). No task may contain either.
2. **Local grants wider than hosted** (`auto_expose_new_tables` unset). Symptom: tests green, production 42501.
3. **Instant Rollback silently stops auto-release.** Undo by promoting.
4. **Skipped job read as success.** The `gate` job needs `if: always()`.
5. **Lockfile rewritten to the mirror** by any install, including `shadcn add`.
6. **Vitest runs Playwright specs** unless `include` is set.
7. **TZ tests passing in the wrong zone** (threads pool, typo in zone name).
8. **Size check racing the zoom animation.**
9. **`"use client"` page cannot export `metadata`**, so `noindex` would be lost.
10. **`shadcn init` without `-p`** hangs an unattended task.

## State of the Art

| Old | Current | Impact |
|---|---|---|
| Local Supabase `config.toml` | CLI 3.8.0 init writes `config.jsonc` | Update CONTEXT wording |
| New `public` tables auto-granted | Explicit grants required (hosted, 2026-10-30) | Every migration needs `grant`; set the local flag |
| Push = release | Vercel Deployment Checks hold the domain | No deploy token needed |

## Environment Availability

| Dependency | Required by | Available | Notes |
|---|---|---|---|
| Node 24.24.0 via nvm | all | yes | Shell default is v25.8.2 |
| `gh` (scopes repo, workflow) | pushing workflows, reading runs | yes | |
| Vercel CLI via `npx` | reading deployments, adding check | yes, authenticated | |
| Docker | local `supabase db start` | CLI 28.1.1, **daemon not running** | Fallback: CI is authoritative |
| `psql` / Postgres | none | no | Not needed |
| Playwright Chromium | e2e | yes | |
| Playwright WebKit (1.66.1 build) | e2e | **no** | `npx playwright install webkit` |
| Real iPhone | criterion 4, theme | user only | |

## Validation Architecture

### Test framework

| Property | Value |
|---|---|
| Frameworks | Vitest 5.1.2, Playwright 1.66.1, pgTAP via Supabase CLI 3.8.0 |
| Config | `vitest.config.ts` (needs `include`), `playwright.config.ts` (new), `supabase/config.jsonc` (new) |
| Quick run | `node scripts/check-gates.mjs && npm run lint && npm run typecheck && npm test` |
| Full suite | quick run, then `npm run test:e2e`, then `npx supabase db start && npx supabase test db` (CI if no Docker) |

### Success criteria -> test map

| Criterion | Behaviour | Type | Command | Exists |
|---|---|---|---|---|
| 1 / APP-02 | Dark before hydration; flip without reload | e2e | `npx playwright test e2e/theme.spec.ts` | Wave 0 |
| 1 | No flash on real phone, OS flip | **manual** | UI-SPEC "By hand" 1 | n/a |
| 2 | Same Monday in 3 zones at 00:30 and 23:30 | unit | `npm test` | Wave 0 |
| 2 | `Date` rejected | typecheck | `npm run typecheck` | Wave 0 |
| 3 | RLS and grants per role | pgTAP | `npx supabase test db` | Wave 0 |
| 3 | Broken policy red, revert green | **one-off, semi-manual** | proof branch, two run URLs | n/a |
| 4 | 44/48px, overlays, 16px fields, no sideways scroll, selected = foreground, `noindex` | e2e | `npx playwright test e2e/touch.spec.ts e2e/pages.spec.ts` | Wave 0 |
| 4 | No iOS zoom; calendar, select, drawer by thumb | **manual** | UI-SPEC "By hand" 2-5 | n/a |
| 5 | Each gate fails on a bad fixture | unit | `npm test` | Wave 0 |
| 5 | Each gate passes on the repo | static | `node scripts/check-gates.mjs && npm run lint` | Wave 0 |
| D-12 | Failed check does not reach production | **one-off, semi-manual** | Q1 proof | n/a |

### Sampling rate

- Per task commit: quick run.
- Per wave merge: push and require green `gate`.
- Phase gate: `gate` green on `main`, both proofs linked, iPhone checks done.

### Wave 0 gaps

- [ ] `vitest.config.ts` `include`; drop `--passWithNoTests`
- [ ] `playwright.config.ts`, `e2e/`; drop `--pass-with-no-tests`
- [ ] `scripts/check-gates.mjs` and its test; `semver` devDependency
- [ ] `supabase/config.jsonc`, `supabase/tests/database/`
- [ ] `.github/workflows/ci.yml`
- [ ] Local WebKit install

## Security Domain

ASVS level 1, block on high.

| ASVS area | Applies | Control |
|---|---|---|
| V2 Authentication, V3 Session | no | Phase 3 |
| V4 Access control | yes | Grants and RLS asserted per role in pgTAP |
| V5 Input validation | no | No input is submitted anywhere in this phase |
| V6 Cryptography | no | |
| V14 Configuration / build | yes | Below |

| Threat | STRIDE | Severity | Mitigation |
|---|---|---|---|
| Compromised third-party action | Tampering | high | Only `actions/*`, pinned by full SHA: checkout `3d3c42e5aac5ba805825da76410c181273ba90b1` (v7.0.1), setup-node `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce` (v7.2.0), upload-artifact `cf430e030ddbb5b0abf93d22962f4752f3646cd9` (v7.0.2) [VERIFIED: gh api] |
| Over-powered `GITHUB_TOKEN` | Elevation | high | Top-level `permissions: contents: read`; `persist-credentials: false`. Repo default is already read [VERIFIED] |
| Fork pull request runs CI with privileges | Elevation | high | No `pull_request_target`; no `pull_request` trigger; no secrets exist to leak |
| Deploy token leak (only if fallback C) | Elevation | high | Secret scoped to the deploy job, `main` only |
| Broken or unchecked build reaches production | Tampering | high | Deployment Check; proven once |
| Tests or CLI touch the live database | Tampering | high | No credentials in CI, no `link`, no `--remote` |
| Public test page leaks data or is abused | Info disclosure | low | Static samples only; no Supabase import (ESLint), no server action, no env; `noindex`, unlinked. The URL is visible in the public repo, which is acceptable |
| Private mirror host or `.env` committed to a public repo | Info disclosure | medium | Lockfile gate; `.npmrc` and `.env*` already ignored |
| Playwright report artifact on a public repo | Info disclosure | low | Contains only the sample pages; upload on failure only |

Fork-PR note: without a `pull_request` trigger a fork cannot run this workflow; a fork could propose its own workflow file, which GitHub runs with a read-only token and no secrets. [ASSUMED: GitHub default behaviour, not re-read]

## Code Examples

See Q1 (gate job), Q2 (config, CI job, pgTAP), Q4 (theme tests), Q6 (TZ and type tests), Q7 (AST check).

## Contradictions with existing documents

| Document | Says | Found |
|---|---|---|
| CONTEXT code_context | `supabase/config.toml` | CLI 3.8.0 creates `config.jsonc` |
| UI-SPEC Design System | `init --template next --base base` | Also needs `-p nova` |
| UI-SPEC Verification 3 | Reduced motion is what stops the random failure | Not sufficient; also wait for animations |
| ARCHITECTURE Pattern 2 | `fmt` uses `toISOString().slice` | Fails criterion 5 |
| PITFALLS P1-P3 | `lib/date/week.ts` | CLAUDE.md wins: `src/lib/domain/week.ts` |
| PITFALLS P3 | `weekStartsOn` allowed in the week module | Criterion 5: nowhere in `src/` |
| STACK.md | `supabase@3.7.0` | Repo has 3.8.0 |
| CLAUDE.md | "Uses the `cn` package, not a hand-rolled `lib/utils.ts`" | `init` creates `src/lib/utils.ts` as a re-export; keep it (`components.json` aliases it) |

## Assumptions Log

| # | Claim | Risk if wrong |
|---|---|---|
| A1 | Deployment Checks hold `macroweek-mu.vercel.app` | Gate fails open; Q1 proof catches it; fallback C |
| A2 | Deployment Checks work on Hobby (docs say "all projects") | Cannot add the check; fallback C |
| A3 | pgTAP SQL runs as written | Syntax or plan-count fixes in the task |
| A4 | CI durations and that disabling services speeds `db start` | Slower releases only |
| A5 | Sonner colours misbehave without `theme` | Extra or unneeded CSS |
| A6 | Package legitimacy (slopcheck not run) | Supply chain; mitigated by official CLI origin |
| A7 | Workflow-never-ran leaves the deployment held | A release could hang or slip; observe during proof |
| A8 | Fork-PR default token behaviour; Actions log retention | Minor |

## Open Questions (RESOLVED)

1. **Does the hold cover the `.vercel.app` project domain?** Strong indirect evidence. **RESOLVED:** the plans settle it with the live proof in 02-07, with fallback C as a described decision.
2. **What does the check `timeout` (default 300 s) do for a GitHub check run?** Undocumented. The full pipeline may exceed 5 minutes. Set it high if added by CLI, and on the first green release confirm promotion happened. If added in the dashboard, read it back with `vercel project checks --json`. **RESOLVED:** 02-07 sets or reads back the timeout and confirms that the first green release is promoted.
3. **Can the GitHub check be selected before it has ever run?** Assume not: merge `ci.yml` first, then add the check. **RESOLVED:** `ci.yml` runs on `main` in 02-01, long before 02-07 adds the check.

## User-only actions

1. Approve or perform adding the `gate` Deployment Check in Vercel.
2. Only if fallback C: create a Vercel token and add `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` as GitHub secrets.
3. iPhone checks on the live URL.
4. Optionally start Docker Desktop for local pgTAP.

## Sources

**Primary (HIGH):** hands-on scratch experiments (shadcn, Playwright, Vitest, gates); supabase/cli v3.8.0 source; `@vercel/build-utils` 15.17.0; read-only Vercel and GitHub API calls.
**Official docs:** [Deployment Checks](https://vercel.com/docs/deployment-checks), [changelog](https://vercel.com/changelog/block-vercel-deployment-promotions-with-github-actions), [Promoting](https://vercel.com/docs/deployments/promoting-a-deployment), [Instant Rollback](https://vercel.com/docs/instant-rollback), [Cron management](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs), [Git configuration](https://vercel.com/docs/project-configuration/git-configuration), [Node versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions), [Hobby plan](https://vercel.com/docs/plans/hobby), [Supabase CI testing](https://supabase.com/docs/guides/deployment/ci/testing), [Supabase grants changelog](https://supabase.com/changelog/45329-breaking-change-tables-not-exposed-to-data-and-graphql-api-automatically), [Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions).
**Community (LOW):** next-themes issues #385, #387, #397 (titles only).

## Metadata

**Confidence:** shadcn, theme, sizing, TZ, gates: HIGH (executed). Supabase behaviour: HIGH from source, SQL unexecuted. Release blocking: MEDIUM until the live proof.
**Research date:** 2027-01-01. **Valid until:** about 2027-01-15 (Vercel and Supabase CLI move quickly).
