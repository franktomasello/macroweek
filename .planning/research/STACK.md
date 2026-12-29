# Stack Research

**Domain:** Single-user weekly fitness planning/tracking PWA (Next.js + Supabase, Vercel Hobby)
**Researched:** 2026-12-29
**Confidence:** HIGH (all version numbers verified against the live npm registry and official docs on 2026-12-29; training data was materially stale and was discarded)

> **Read this first — three charter-breaking findings**
>
> 1. **`CLAUDE.md` and `PROJECT.md` say "Next.js 15". Next.js 15 is in maintenance.** Current stable is **16.5.3** (16.0.0 shipped 2025-10-22; 16.5.3 on 2026-12-17). Next 15 only receives backports via the `backport` dist-tag (`15.5.31`). A greenfield project started today should be Next 16. **Action: update the charter.**
> 2. **Do NOT install `typescript@latest`.** npm `latest` is **TypeScript 7.1.2** (the Go-native compiler). `typescript-eslint` and `eslint-config-next@16.5.3` both declare `peerDependencies.typescript: ">=4.8.4 <6.1.0"` — they **cannot type-lint on TS 7** without an experimental package-alias hack. Pin **TypeScript 6.0.3**. This project's CI gates are load-bearing (solo dev, no reviewer); breaking typed linting to chase a compiler is a bad trade. See [Version Compatibility](#version-compatibility).
> 3. **Tailwind v4 is definitively current, and shadcn/ui has moved to Base UI.** Tailwind **4.3.5**; v3 is parked on a `v3-lts` maintenance tag (`3.4.19`). shadcn CLI **4.24.1** defaults new projects to **Base UI** (`base-nova` style), not Radix, and the `Form` component has been replaced by `Field`. Details below.

---

## Recommended Stack

### Core Technologies

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| **Next.js** | `16.5.3` | App Router framework, SSR, Server Actions, route handlers, native PWA manifest | Current stable. Turbopack is default for `dev` **and** `build` (no flag needed), routing/prefetch overhaul, native `app/manifest.ts`. Next 15 is maintenance-only — starting there means an immediate migration. Engine requirement: `node >=20.9.0`. |
| **React / React DOM** | `19.3.1` | UI runtime | Next 16's App Router requires React 19.2+ and ships a canary with 19.2 features (View Transitions, `useEffectEvent`, `Activity`). `19.3.1` is npm `latest` (2026-10-14). |
| **TypeScript** | **`6.0.3`** (NOT 7.x) | Type system | Next 16 requires `>=5.1.0`. TS 6.0.3 is the newest version inside the `<6.1.0` ceiling that `typescript-eslint` and `eslint-config-next` accept. typescript-eslint's own docs: TypeScript 6 is "what we recommend for most projects." |
| **Tailwind CSS** | `4.3.5` | Styling | v4 is current and v3 is maintenance-only. CSS-first config: no `tailwind.config.js`, theme lives in `@theme inline` inside `globals.css`. Required by current shadcn/ui registry output. |
| **`@tailwindcss/postcss`** | `4.3.5` | Tailwind's PostCSS plugin | Next.js uses the PostCSS path (not the Vite plugin). This replaces the v3 `tailwindcss` + `autoprefixer` PostCSS entries entirely. |
| **shadcn CLI** | `4.24.1` | Component distribution (not a dependency — it writes source into your repo) | Current CLI. Generates Tailwind v4 + Base UI components. Package is `shadcn`; the old `shadcn-ui` package is dead at `0.9.5`. |
| **Base UI** | `@base-ui/react@1.10.0` | Headless accessible primitives under shadcn components | shadcn's default primitive since July 2026. **Note the package rename:** `@base-ui-components/react` is deprecated on npm ("Package was renamed to @base-ui/react") and frozen at `1.0.0-rc.0`. The live shadcn registry imports `@base-ui/react/*`. |
| **Recharts** | `3.8.0` (registry pin) / `3.11.3` (npm latest) | Charts for weekly trends | Peer deps natively list `react ^19.0.0` — no `react-is` override needed. shadcn's `chart` registry item pins `recharts@3.8.0`; taking `3.11.3` works but you own the diff. **No SSR support — chart components must be `"use client"`.** |
| **`@supabase/supabase-js`** | `2.121.0` | Postgres client + auth | Required peer of `@supabase/ssr` (`^2.114.0`). |
| **`@supabase/ssr`** | `0.12.7` | Cookie-based auth for Next.js App Router | The **only** supported Supabase SSR path. `@supabase/auth-helpers-nextjs` is **formally deprecated on npm**. |
| **`next-themes`** | `0.4.6` | OS-aware light/dark | Still the shadcn-documented approach, and it is a hard dependency of shadcn's `sonner` registry item. Avoids flash-of-wrong-theme via a pre-hydration inline script. |
| **Node.js** | `24.x` (≥ **24.15**) | Runtime | Vercel supports **26.x (default), 24.x, 22.x**. The 24 LTS pin in the charter is valid, but **you must set `engines.node` explicitly** or new Vercel projects get 26.x. Vitest 5 + jsdom 31 require ≥24.15 specifically. |

### Supporting Libraries

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `cn` | `0.5.2` | Compiled class-name merge | **New in the current shadcn registry.** Every `base-nova` component declares `"dependencies": ["cn"]` and imports `from "cn"`. It is a drop-in replacement for `clsx` + `tailwind-merge`. Let the CLI install it; don't hand-roll `lib/utils.ts` unless you deliberately opt out. |
| `tw-animate-css` | `1.5.0` | Animation utilities for Tailwind v4 | Imported by shadcn's `globals.css`. Replaces the v3-era `tailwindcss-animate` plugin (no JS plugins in v4). |
| `react-hook-form` | `7.94.0` | Form state | Pair with shadcn's `Field` component. Needed for the macro-targets form (8 numeric inputs) and the cardio/sleep logs. |
| `zod` | `4.6.7` | Schema validation | Validate Server Action inputs **server-side** (grams must be non-negative integers, sleep hours bounded, `week_start` is a Monday). Share schemas between client form and Server Action. |
| `@hookform/resolvers` | `7.0.25` | Bridges Zod ↔ RHF | Only if you validate on the client too. Server-side Zod validation is non-negotiable; client-side is UX polish. |
| `sonner` | `2.0.8` | Toasts | shadcn's `sonner` registry item; pulls `next-themes` for theme-matched toasts. Use for "logged" confirmations — minimum taps at the gym means no confirmation dialogs. |
| `react-day-picker` | `10.0.3` | Calendar engine | Dependency of shadcn `calendar` (which the date-picker composes with `popover`). Needed for "pick the day I'm logging". |
| `date-fns` | `4.4.0` | Date math | Dependency of shadcn `calendar` **and** a peer dep of `@base-ui/react` (`^4.0.0`), so it is in your tree regardless. Use it for the Monday-week-start logic (`startOfWeek(d, { weekStartsOn: 1 })`) in **one** helper, per the charter. |
| `lucide-react` | `1.95.0` | Icons | Default icon set for shadcn components. |
| `web-push` | `4.0.0` | VAPID push | **Only if** you add push notifications. Not a v1 requirement — skip it. |

### Development Tools

| Tool | Version | Purpose | Notes |
|------|---------|---------|-------|
| `eslint` | `10.17.0` | Linting | **Flat config only.** `@next/eslint-plugin-next` now defaults to flat config. Requires `eslint-config-next@>=16.4.0` for ESLint 10 support. |
| `eslint-config-next` | `16.5.3` | Next.js lint rules | Bundles `eslint-plugin-react-hooks` **v7** (up from v5), whose recommended set errors on new rules like `react-hooks/set-state-in-effect`. This will bite the theme-toggle / localStorage patterns — use `next-themes` rather than hand-rolled effects. |
| `typescript-eslint` | `8.77.0` | Typed linting | Peer: `eslint ^8.57 \|\| ^9 \|\| ^10`, `typescript >=4.8.4 <6.1.0`. **Note:** the npm `latest` dist-tag currently points at `8.77.1-alpha.0` — pin `8.77.0` explicitly. |
| `vitest` | `5.1.2` | Unit tests | Next.js docs explicitly call out that Vitest 5 + jsdom 31 need **Node ≥24.15**. |
| `@vitejs/plugin-react` | `6.4.0` | JSX transform for Vitest | Per official Next.js Vitest guide. |
| `jsdom` | `31.3.0` | DOM environment | |
| `@testing-library/react` | `16.3.3` | Component tests | |
| `@testing-library/dom` | latest | Queries | Next docs now list `@testing-library/dom` explicitly alongside `@testing-library/react`. |
| `vite-tsconfig-paths` | latest | `@/*` alias resolution in Vitest | Required for TS projects. |
| `@types/node` | **`24.x`** (`24.19.5`) | Node typings | **Do not take `latest` (`26.6.12`).** Next.js docs: install `@types/node@24` to match the Node 24 runtime and satisfy Vitest 5's peer dep. |
| `@types/react` / `@types/react-dom` | `19.3.4` | React typings | DefinitelyTyped publishes `ts7.1`/`ts6.0`/`ts5.x` tags; `19.3.4` serves all of them. |
| `@playwright/test` | `1.66.1` | E2E | **Load-bearing here.** Vitest cannot test async Server Components, and jsdom does not run the App Router navigation runtime. Auth flows, the weekly view, and PWA install are only verifiable E2E. Also a declared peer of `next@16`. |
| `prettier` | `3.10.3` | Formatting | |
| `prettier-plugin-tailwindcss` | `0.8.1` | Class sorting | Peer: `prettier ^3.0`. Makes long mobile-first class strings reviewable. |
| `supabase` (CLI) | **`3.7.0`** | Migrations + type generation | **Trap: the npm `latest` dist-tag is a prerelease (`4.0.0-next.161`).** `npm i -D supabase` installs a prerelease. Pin `3.7.0` (published 2026-12-17). |
| `@next/codemod` | `16.5.3` | Codemods | Not needed greenfield, but useful for future majors. |

---

## Installation

```bash
# 0) Node — must be 24.15+ for the test stack
node -v        # expect v24.15.x or newer in the 24 line
echo "24" > .nvmrc
```

```bash
# 1) Scaffold. Next 16 prompts: TypeScript / linter / React Compiler /
#    Tailwind / App Router / Cache Components / import alias.
#    Answer: TS=Yes, linter=ESLint, React Compiler=No, Tailwind=Yes,
#            App Router=Yes, Cache Components=No, alias=@/*
npx create-next-app@latest macroweek
```

```bash
# 2) PIN TYPESCRIPT TO 6 — this is the single most important line here.
npm install -D typescript@6.0.3 @types/node@24 @types/react@latest @types/react-dom@latest
```

```bash
# 3) Tailwind v4 (create-next-app --tailwind already does this; verify)
npm install tailwindcss@4.3.5 @tailwindcss/postcss@4.3.5 postcss
# Confirm there is NO tailwind.config.js/ts in the repo.
```

```bash
# 4) shadcn/ui — Base UI default, Next template
npx shadcn@latest init --template next --base base

# Components this app actually needs (all verified present in base-nova):
npx shadcn@latest add button card field input label textarea select \
  switch radio-group toggle-group tabs dialog sheet popover calendar \
  separator skeleton badge alert sonner chart spinner empty \
  input-group button-group dropdown-menu
```

```bash
# 5) Supabase
npm install @supabase/supabase-js@2.121.0 @supabase/ssr@0.12.7
npm install -D supabase@3.7.0          # NOT supabase@latest (prerelease)
```

```bash
# 6) Theming, forms, dates
npm install next-themes@0.4.6 react-hook-form@7.94.0 zod@4.6.7 @hookform/resolvers@7.0.25
# date-fns + react-day-picker + lucide-react + cn + tw-animate-css
# arrive via `shadcn add calendar/chart/sonner` — don't double-install.
```

```bash
# 7) Testing + lint/format
npm install -D vitest@5.1.2 @vitejs/plugin-react@6.4.0 jsdom@31.3.0 \
  @testing-library/react@16.3.3 @testing-library/dom vite-tsconfig-paths
npm install -D @playwright/test@1.66.1 && npx playwright install --with-deps chromium
npm install -D typescript-eslint@8.77.0 prettier@3.10.3 \
  eslint-config-prettier@10.2.0 prettier-plugin-tailwindcss@0.8.1
```

```jsonc
// package.json — pin the Vercel runtime, or you get Node 26 by default
{
  "engines": { "node": "24.x" },
  "scripts": {
    "dev": "next dev",                 // no --turbopack flag in Next 16
    "build": "next build",
    "start": "next start",
    "lint": "eslint .",                // `next lint` was REMOVED in Next 16
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:e2e": "playwright test",
    "db:types": "supabase gen types typescript --remote=\"$SUPABASE_PROJECT_REF\" --schema public > lib/database.types.ts"
  }
}
```

---

## Configuration: the parts that changed recently

### `postcss.config.mjs` (Tailwind v4)

```js
const config = { plugins: { "@tailwindcss/postcss": {} } };
export default config;
```

No `autoprefixer`, no `tailwindcss` plugin entry. Both are v3-era and will error or no-op.

### `app/globals.css` (Tailwind v4 + shadcn)

```css
@import "tailwindcss";
@import "tw-animate-css";
@import "shadcn/tailwind.css";

@custom-variant dark (&:is(.dark *));

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  /* ...card/popover/primary/secondary/muted/accent/destructive/border/input/ring... */
  --color-chart-1: var(--chart-1);
  /* ...chart-2..5, radius-sm..4xl, sidebar-* ... */
}

:root { --radius: 0.625rem; --background: oklch(1 0 0); /* ...oklch tokens... */ }
.dark { --background: oklch(0.145 0 0); /* ...dark oklch tokens... */ }

@layer base {
  * { @apply border-border outline-ring/50; }
  body { @apply bg-background text-foreground; }
}
```

Three things to internalize:
- Theme tokens are **CSS variables in `@theme inline`**, not a JS config object. Adding a brand colour = add a `--color-*` line here, nothing else.
- Dark mode is a **`@custom-variant`**, not `darkMode: 'class'` in a config file.
- Colours are **oklch**, not HSL. The old `hsl(var(--primary))` wrapper pattern is gone — chart colours are consumed as `var(--chart-1)` directly. If you copy a pre-2026 shadcn chart snippet it will render wrong.

### `components.json`

```jsonc
{
  "style": "base-nova",
  "rsc": true,
  "tailwind": {
    "config": "",            // MUST be empty string for Tailwind v4
    "css": "app/globals.css",
    "baseColor": "neutral",
    "cssVariables": true
  }
}
```

A stale path in `tailwind.config` is the #1 reported shadcn-on-v4 failure and produces a confusing error.

### `next.config.ts`

```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {},              // was experimental.turbopack in 15 — now top-level
  // eslint: {}               // REMOVED in 16 — the option no longer exists
  // experimental: { ppr }    // REMOVED — use top-level cacheComponents instead
};

export default nextConfig;
```

### Supabase client trio (Next 16 shapes)

`lib/supabase/client.ts` — `createBrowserClient(url, publishableKey)`.

`lib/supabase/server.ts` — **`cookies()` must be awaited** (Next 16 fully removed sync access):

```ts
const cookieStore = await cookies();
return createServerClient(url, key, {
  cookies: {
    getAll() { return cookieStore.getAll(); },
    setAll(cookiesToSet, _headers) {
      try { cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options)); }
      catch { /* Server Component — the proxy handles refresh */ }
    },
  },
});
```

**`proxy.ts` at the repo root, not `middleware.ts`.** Next 16 renamed the convention; export a function named `proxy`. The `proxy` runtime is `nodejs` and **cannot be configured to edge** — fine here, since `@supabase/ssr` is Node-friendly.

Four pitfalls packed into this area:
1. **Never `return NextResponse.next()` fresh** from the proxy after calling Supabase — you drop refreshed auth cookies and the user is silently logged out on token rotation. Rebuild `supabaseResponse` inside `setAll` and return *that* object.
2. **`setAll` now takes a second `headers` argument** in current `@supabase/ssr`. Copy them onto the response.
3. **Use `supabase.auth.getClaims()` for authorization**, not `getSession()`. `getSession()` reads the cookie without revalidating the signature; `getClaims()` verifies it. (`getClaims()` is also what current Supabase docs use in the proxy example, replacing the older `getUser()` guidance.)
4. **Env var names changed.** Current docs use `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. The legacy `anon` / `service_role` JWT keys are **deprecated and scheduled for removal in early 2027** — a greenfield project in Dec 2026 should start on `sb_publishable_...` / `sb_secret_...` and never touch the legacy pair.

### Supabase Auth: Google OAuth + magic link, no passwords

- **Disable the email/password provider** in the dashboard. "No passwords" is a config state, not just a UI omission.
- Magic link: `signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo } })`. `shouldCreateUser: false` is the mechanism that enforces "no public signup" from the charter — without it, any email that hits the login form creates a user.
- PKCE flow needs an **`app/auth/confirm/route.ts`** handler calling `verifyOtp({ token_hash, type })`, and the **email template must be edited** to use `{{ .TokenHash }}` instead of the default confirmation URL. This is a dashboard change that is easy to forget and produces "link expired" errors.
- **Redirect URLs** (dashboard → URL Configuration). Supabase supports glob wildcards where `.` and `/` are separators:
  - `http://localhost:3000/**`
  - `https://*-<your-vercel-team-slug>.vercel.app/**` (preview deployments)
  - `https://<prod-domain>/**`
  - Set **Site URL** to production, not `localhost:3000` — it is the fallback for email links.
  - Derive `redirectTo` at runtime from `NEXT_PUBLIC_SITE_URL` with a `NEXT_PUBLIC_VERCEL_URL` fallback, or previews will bounce to production.
- When you pass `redirectTo`, email templates need `{{ .RedirectTo }}` rather than `{{ .SiteURL }}`.

### PWA: use the native manifest, skip the service worker

Next 16 has **built-in** manifest support — `app/manifest.ts` returning `MetadataRoute.Manifest`. Combined with HTTPS (automatic on Vercel) and 192/512 icons in `public/`, that satisfies the charter's only PWA requirement ("install to a phone home screen and use it as a standalone app"). Per Next.js docs: *"you can trigger install prompts without needing offline support."*

**Do not add `@serwist/next` or `next-pwa` in v1.**
- `next-pwa@5.6.0` is abandoned (last meaningful release years ago, webpack-era).
- `@serwist/next@9.6.0` **hooks into webpack**, so it forces `next build --webpack` — giving up Turbopack, which is Next 16's default and the thing making your builds fast. Serwist's answers to this are `@serwist/turbopack` (compiles the SW with esbuild via a route handler) or 9.4+ "config mode". Both work, both are new, and neither is needed for installability.
- If you later want connectivity-aware UI, Next 16 ships an **experimental** `useOffline()` hook from `next/offline` behind `experimental.useOffline`. Docs explicitly say *"not recommended for production."* Note it only retries blocked requests — it is not offline caching.

**Also set** in `app/layout.tsx` metadata: `appleWebApp: { capable: true, statusBarStyle: "default" }`, and `viewport: { viewportFit: "cover" }` plus `theme-color` per colour scheme so the dark theme doesn't produce a white iOS status bar. Charter calls dark mode first-class; the PWA shell is where that visibly breaks.

### Theming (OS-aware, no flash)

shadcn's documented setup, unchanged:

```tsx
// app/layout.tsx
<html lang="en" suppressHydrationWarning>
```
```tsx
<ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
```

`defaultTheme="system"` + `enableSystem` is what makes it follow the OS. `suppressHydrationWarning` is mandatory — `next-themes` writes the class pre-hydration, which React would otherwise flag. `attribute="class"` must match the `@custom-variant dark (&:is(.dark *))` in `globals.css`.

**Warning:** `eslint-plugin-react-hooks` v7 (shipped by `eslint-config-next@16`) errors on `react-hooks/set-state-in-effect`. Hand-rolling a theme toggle that reads `localStorage` in a mount effect will now **fail lint**. Use `next-themes`.

---

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| **TypeScript 6.0.3** | TypeScript 7.1.2 (Go-native `tsc`) | Only if you drop typed ESLint rules entirely, or accept the experimental alias: `npm i -D typescript@npm:@typescript/typescript6@^6.0.2 @typescript/native@npm:typescript@^7.1.2` plus `projectService: { EXPERIMENTAL_backend: 'tsgo' }`. typescript-eslint warns the option "might change in any release" and that it "generally isn't faster than with TypeScript 6 yet." Not worth it on a ~10-table app. |
| **Base UI** (`--base base`) | Radix (`--base radix`), React Aria (`--base aria`) | Radix if you're porting pre-July-2026 shadcn code or hit a Base UI bug. Radix remains fully supported and the shadcn team still runs it in production. Greenfield → take the default so docs/examples match your code. |
| **Native `app/manifest.ts`** | `@serwist/turbopack` 9.6.0 | Only when genuine offline *data* caching becomes a requirement (e.g. logging a workout in a gym basement with no signal). That is a deliberate later phase, not v1. |
| **`cn` 0.5.2** | `clsx` 2.1.1 + `tailwind-merge` 3.7.3 | If you're migrating an older shadcn codebase with an existing `lib/utils.ts`. Greenfield → take what the registry installs. |
| **Vitest 5 + Playwright** | Jest + RTL | No reason. Next.js documents both Vitest and Playwright; Jest adds config burden with no upside here. |
| **Recharts 3.8.0** | Recharts 3.11.3 | 3.11.3 is fine and is npm `latest`; shadcn's registry just pins 3.8.0. Bump it deliberately, not accidentally, and re-verify charts render. |
| **Supabase Postgres** | Drizzle/Prisma on top of Supabase | Generated `Database` types from `supabase gen types typescript` are sufficient for ~5 tables and keep RLS as the single authorization boundary. An ORM adds a second source of schema truth. |

---

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| `@supabase/auth-helpers-nextjs` (`0.15.0`) | **Formally deprecated on npm**: *"Package no longer supported."* Predates the App Router cookie model. | `@supabase/ssr@0.12.7` |
| `typescript@7.x` / `typescript@latest` | `typescript-eslint` + `eslint-config-next` peer-cap at `<6.1.0`. TS 7 ships no stable compiler API; TS 7.0 shipped none at all, 7.1 ships a new/different one. Installing it breaks `npm install` peer resolution and typed linting. | `typescript@6.0.3` |
| `supabase@latest` (CLI) | npm `latest` dist-tag points at the **prerelease** `4.0.0-next.161`. | `supabase@3.7.0` |
| `typescript-eslint@latest` | npm `latest` currently resolves to `8.77.1-alpha.0`. | `typescript-eslint@8.77.0` |
| `@types/node@latest` (`26.6.12`) | Mismatches the pinned Node 24 runtime; Next.js docs specifically call for `@types/node@24`. | `@types/node@24` |
| `tailwindcss@3` | Maintenance-only on the `v3-lts` tag (`3.4.19`). Current shadcn registry output is v4-only (`@theme inline`, `@custom-variant`, oklch, `data-open:` variants). Choosing v3 means rewriting every component the CLI gives you. | `tailwindcss@4.3.5` |
| `tailwind.config.js` / `.ts` | Does not exist in v4. A stale path in `components.json → tailwind.config` is the most-reported shadcn-on-v4 breakage. | `@theme inline` in `globals.css`; `"config": ""` |
| `tailwindcss-animate` | v3 JS plugin; v4 has no JS plugin system. | `tw-animate-css@1.5.0` |
| `autoprefixer` in PostCSS | `@tailwindcss/postcss` handles prefixing. | Single-plugin `postcss.config.mjs` |
| `shadcn-ui` (npm package) | Dead at `0.9.5`; renamed. | `shadcn@4.24.1` |
| `@base-ui-components/react` | Deprecated and renamed; frozen at `1.0.0-rc.0`. | `@base-ui/react@1.10.0` |
| `next-pwa@5.6.0` | Unmaintained, webpack-era. | Native `app/manifest.ts` |
| shadcn `<Form>` component | Replaced by `Field` (Oct 2025). `base-nova/form.json` returns no files; `field.json` is the live item. Copying a 2025-era `<FormField>` tutorial will not match your generated code. | `Field` + `react-hook-form` `Controller`, or plain Server Actions |
| `next lint` | **Removed** in Next 16. `next build` no longer lints. | `eslint .` as a separate CI step |
| `middleware.ts` | Deprecated convention name in Next 16. | `proxy.ts` exporting `proxy()` |
| `.eslintrc.*` | `@next/eslint-plugin-next` defaults to flat config; ESLint 10 drops legacy config. | `eslint.config.mjs` |
| `getSession()` for authorization | Reads the cookie without verifying the signature — spoofable. | `getClaims()` |
| `anon` / `service_role` keys | Deprecated; removal targeted for **early 2027**. | `sb_publishable_...` / `sb_secret_...` |
| `serverRuntimeConfig` / `publicRuntimeConfig` | **Removed** in Next 16. | `process.env` + `NEXT_PUBLIC_` prefix |
| `images.domains` | Deprecated. | `images.remotePatterns` |
| Recharts in a Server Component | Recharts 3 renders an empty chart on the server and can fail the build looking for `document`. | `"use client"` on every chart component |

---

## Stack Patterns by Variant

**If you need offline logging (gym with no signal) — a later milestone, not v1:**
- Add `@serwist/turbopack@9.6.0`, not `@serwist/next`, so you keep Turbopack builds.
- Because of RLS and the single-user model, an IndexedDB write queue replayed on reconnect is simpler than SW response caching.

**If charts render blank or crash the build:**
- Confirm `"use client"` and that `ChartContainer` has an explicit height — Recharts 3 needs a measured parent.
- Confirm chart colours are `var(--chart-1)`, **not** `hsl(var(--chart-1))`. The oklch migration removed the HSL wrapper.

**If `npm install` fails on peer deps:**
- First suspect `typescript`. If `typescript@7.x` landed, `typescript-eslint` and `eslint-config-next` will both reject it. Downgrade to `6.0.3`.

**If auth works locally but not on Vercel previews:**
- Supabase redirect allow-list is missing `https://*-<team-slug>.vercel.app/**`, or `redirectTo` is hardcoded to production.

**If you must stay on Next 15 (charter as written):**
- Pin `next@15.5.31` (the `backport` tag). You keep sync-compatible request APIs and `middleware.ts`, but you give up Turbopack-by-default and inherit a migration. Not recommended greenfield.

---

## Version Compatibility

| Package A | Compatible With | Notes |
|-----------|-----------------|-------|
| `next@16.5.3` | `node >=20.9.0`; `react ^19.0.0` | Declared `engines`/`peerDependencies`. Vercel runtime choice is independent — pin `24.x` via `engines.node`. |
| `next@16.5.3` | `typescript >=5.1.0` | Next itself is permissive; **the ESLint stack is the binding constraint.** |
| `eslint-config-next@16.5.3` | `eslint >=9.0.0`, `typescript >=4.8.4 <6.1.0` | **Hard ceiling at TS 6.0.x.** ESLint 10 needs `eslint-config-next >=16.4.0`. |
| `typescript-eslint@8.77.0` | `eslint ^8.57 \|\| ^9 \|\| ^10`, `typescript >=4.8.4 <6.1.0` | Same ceiling. `@typescript-eslint/typescript-estree` has added *experimental* `@typescript/native` (TS 7.1 / tsgo) and `tsrs` peer slots — alpha only. |
| `@supabase/ssr@0.12.7` | `@supabase/supabase-js ^2.114.0` | `2.121.0` satisfies. Docs require `@supabase/ssr >= 0.10.0`. |
| `@base-ui/react@1.10.0` | `react ^17 \|\| ^18 \|\| ^19`, `date-fns ^4.0.0`, `@date-fns/tz ^1.2.0` | `date-fns` and `@date-fns/tz` are peers — they must be present even if you don't import them directly. |
| `recharts@3.11.3` | `react ^19.0.0`, `react-dom ^19`, `react-is ^19`, `@types/react *` | React 19 is a first-class peer. The pre-3.x `react-is` override workaround is obsolete. shadcn's registry pins `3.8.0`. |
| `vitest@5.1.2` + `jsdom@31.3.0` | `node >=24.15` | Explicitly documented by Next.js. **This is why 24.15, not just "24", is the floor.** |
| `prettier-plugin-tailwindcss@0.8.1` | `prettier ^3.0` | |
| Vercel runtime | Node `26.x` (default), `24.x`, `22.x` | `engines.node: "24.x"` in `package.json` **overrides** the dashboard setting. Without it, new projects default to 26.x. |

**Compatibility verdict:** every pairing in the recommended stack resolves cleanly **provided TypeScript is pinned to 6.0.3**. That is the only genuine conflict in the stack, and it is a hard `npm install` / typed-lint failure rather than a subtle one.

---

## Confidence by Area

| Claim | Confidence | Basis |
|-------|------------|-------|
| All version numbers | **HIGH** | Live `npm view` against registry.npmjs.org, 2026-12-29, including `dist-tags` and publish dates. |
| Next 16 breaking changes | **HIGH** | Official upgrade guide, `lastUpdated: 2026-12-15`. |
| TS 7 incompatibility with typed linting | **HIGH** | Declared `peerDependencies` on `typescript-eslint@8.77.0` and `eslint-config-next@16.5.3`, plus typescript-eslint's own "Typed Linting with TypeScript 7" post recommending TS 6. |
| Tailwind v4 is current, v3 maintenance | **HIGH** | `tailwindcss` `latest=4.3.5`, `v3-lts=3.4.19`; official Next.js framework guide shows no JS config. |
| shadcn defaults to Base UI; `base-nova`; `cn`; `Field` over `Form` | **HIGH** | Live registry JSON fetched from `ui.shadcn.com/r/styles/base-nova/*` showing `@base-ui/react/dialog` imports, `"dependencies": ["cn"]`, `recharts@3.8.0` pin, and an empty `form.json` vs a populated `field.json`. |
| Supabase `@supabase/ssr` + `proxy.ts` + `getClaims()` + publishable keys | **HIGH** | Official Supabase Next.js server-side auth guide and API-keys page; `auth-helpers-nextjs` deprecation read from npm metadata. |
| Vercel Node 22/24/26, default 26 | **HIGH** | Official Vercel docs, `lastUpdated: 2026-10-29`. |
| PWA: native manifest sufficient, Serwist unnecessary for v1 | **MEDIUM-HIGH** | Next.js PWA guide states install prompts don't require offline support (HIGH). The Serwist/Turbopack incompatibility details come from maintainer discussions and community reports rather than a single authoritative page (MEDIUM) — verify at the time you actually need offline. |
| Recharts 3 has no SSR support | **MEDIUM-HIGH** | Peer deps confirm React 19 (HIGH). The "renders empty on server / needs `use client`" behaviour is from the project's own issue tracker and consistent secondary reporting (MEDIUM-HIGH). |
| `eslint-plugin-react-hooks` v7 breaks localStorage-in-effect patterns | **HIGH** | Called out verbatim in the Next.js 16 upgrade guide. |
| shadcn component availability for this app | **HIGH** | HTTP 200 verified for all 17 needed `base-nova` registry items. |

---

## Sources

- **npm registry** (`npm view`, 2026-12-29) — versions, `dist-tags`, `peerDependencies`, `engines`, publish dates, deprecation flags for all packages listed. HIGH.
- **shadcn/ui live registry** — `https://ui.shadcn.com/r/styles/base-nova/{dialog,chart,calendar,form,field,sonner,...}.json`; authoritative for what the CLI actually writes. HIGH.
- https://nextjs.org/docs/app/guides/upgrading/version-16 (`lastUpdated: 2026-12-15`) — async request APIs, Turbopack default, `middleware`→`proxy`, `next lint` removal, caching APIs, ESLint flat config, react-hooks v7, Node/TS/React minimums. HIGH.
- https://nextjs.org/docs/app/guides/progressive-web-apps (`lastUpdated: 2026-11-23`) — `app/manifest.ts`, install criteria, Serwist pointer, SW security headers. HIGH.
- https://nextjs.org/docs/app/api-reference/functions/use-offline — experimental status, `experimental.useOffline`. HIGH.
- https://nextjs.org/docs/app/guides/testing/vitest (`lastUpdated: 2026-11-17`) — Vitest 5 / jsdom 31 Node ≥24.15 requirement, `@types/node@24`, async-RSC limitation, Playwright recommendation. HIGH.
- https://typescript-eslint.io/blog/native-typescript-backends/ — "TypeScript 6 … is what we recommend for most projects"; `EXPERIMENTAL_backend: 'tsgo'`; alias install commands. HIGH.
- https://tailwindcss.com/docs/installation/framework-guides/nextjs — v4 PostCSS setup, no JS config. HIGH.
- https://tailwindcss.com/blog — v4.0 (2025-01-22), v4.1 (2025-04-03), v4.3 (2026-05-08). HIGH.
- Context7 `/websites/ui_shadcn` — `globals.css` template, `components.json` schema (`"config": ""` for v4), `shadcn init` flags incl. `--base base|radix|aria` and `--preset nova`. HIGH.
- https://supabase.com/docs/guides/auth/server-side/nextjs — client/server/proxy setup, `getAll`/`setAll(cookiesToSet, headers)`, `getClaims()` over `getSession()`, publishable-key env vars. HIGH.
- https://supabase.com/docs/guides/api/api-keys — publishable/secret vs legacy `anon`/`service_role`, early-2027 deprecation. HIGH.
- https://supabase.com/docs/guides/auth/redirect-urls — glob wildcards, Vercel preview patterns, `{{ .RedirectTo }}`. HIGH.
- https://supabase.com/docs/guides/auth/auth-email-passwordless — `signInWithOtp`, `shouldCreateUser: false`, `/auth/confirm` + `verifyOtp`, `{{ .TokenHash }}`. HIGH.
- https://supabase.com/docs/guides/api/rest/generating-types — `supabase gen types typescript --remote=...`. HIGH.
- https://vercel.com/docs/functions/runtimes/node-js/node-js-versions (`lastUpdated: 2026-10-29`) — 26/24/22 supported, 26 default, `engines.node` override. HIGH.
- https://github.com/shadcn-ui/ui/discussions/9505 and shadcn Field/forms docs — `Field` replacing `Form`. MEDIUM-HIGH.
- https://github.com/recharts/recharts/issues/4336, /4558 — SSR limitation, React 19 history. MEDIUM-HIGH.
- Serwist discussions/issues (serwist#314, Turbopack threads) — `@serwist/next` is webpack-bound; `@serwist/turbopack` is the Turbopack path. MEDIUM.

---

## Open Questions / Gaps

1. **Base UI vs Radix for a portfolio piece.** Base UI is the shadcn default and all 17 needed components exist, but `@base-ui/react` hit 1.0.0 only in Dec 2025 and is iterating fast (1.10.0 shipped 2026-12-18). Radix is the more battle-tested option. I recommend Base UI (docs, examples and the CLI all assume it), but this is a reversible call worth 30 minutes of hands-on checking during scaffolding — specifically the `calendar`/date-picker and `select` on a 390px touch target.
2. **Cache Components / PPR.** Next 16 replaced `experimental.ppr` with top-level `cacheComponents`. For a single-user, fully-authenticated, RLS-gated app, almost nothing is cacheable, so leave it **off** — enabling it surfaces build errors for uncached data outside `<Suspense>`. Not researched in depth because it shouldn't apply here.
3. **`revalidateTag` signature change.** Next 16 requires a second `cacheLife` argument, and `updateTag` is the new read-your-writes API for Server Actions. Relevant to the "log a workout, immediately see the weekly view update" flow, but which of `updateTag` / `refresh` / plain `revalidatePath` is right wasn't settled here — worth a focused look in the data-layer phase.
4. **Recharts 3.8.0 vs 3.11.3.** The 3.8.0→3.11.3 changelog wasn't reviewed. Take the registry pin (3.8.0) initially; bump deliberately.
5. **React Compiler.** Stable in Next 16 (`reactCompiler: true`) but off by default and adds Babel to the build. Recommend leaving it off for v1 — build-time cost for no measurable gain on an app this size.
6. **Supabase CLI 4.0 prerelease.** 4.x is actively prereleasing (`next.161`). If it goes stable mid-project, re-check `gen types` flag names (`--remote` vs the older `--project-id`).

---
*Stack research for: single-user weekly fitness planning/tracking PWA*
*Researched: 2026-12-29*
