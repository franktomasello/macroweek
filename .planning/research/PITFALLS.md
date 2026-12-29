# Pitfalls Research

**Domain:** Single-user weekly fitness planner/tracker (PWA) — Next.js 15 App Router + TS strict + Tailwind + shadcn/ui + Recharts + Supabase (Postgres + Auth) on Vercel Hobby
**Researched:** 2026-12-29
**Confidence:** HIGH for stack-specific pitfalls (verified against Supabase/Vercel/shadcn official sources and real reported issues). MEDIUM for domain/UX pitfalls (community sources, verified across multiple reports).

> Ranked by **probability × blast radius**. P1–P10 are the ones that will actually bite
> this project. Everything below P10 is real but survivable.

---

## Critical Pitfalls

### P1: The evening-gym date bug — server "today" is tomorrow

**What goes wrong:**
The developer finishes a workout at 21:00 local time, opens the PWA, taps "log today's
workout" — and it lands on **tomorrow's** date. Or the weekly view shows the current week
as already rolled over. Later, trends are subtly wrong and the fix requires a data repair
migration.

**Why it happens:**
Vercel Functions run in UTC. `new Date()` in a Server Component or Server Action produces
a UTC instant; derive a calendar date from it and you get the UTC calendar date, not the
phone's. For a US Eastern user that is wrong from **19:00 until midnight local, every
single day** (UTC-5 in winter, UTC-4 in summer) — which is precisely when gym logging
happens. The project's own stated usage pattern ("on a phone, in a gym") maximises
exposure to this exact window.

Confirmed as a known Next.js App Router class of bug: "Server Components run in your cloud
region's timezone (usually UTC), while Client Components hydrate inside the viewer's local
timezone."

**How to avoid:**
1. **Never compute "today" on the server.** Make it an explicit input, not an ambient value.
2. Compute it on the client and pass it in:
   ```ts
   // lib/date/today.ts  — client-only
   export function todayIso(): IsoDate {
     // en-CA formats as YYYY-MM-DD; this is the canonical trick
     return new Intl.DateTimeFormat("en-CA").format(new Date()) as IsoDate;
   }
   ```
   `Intl.DateTimeFormat('en-CA')` yields `YYYY-MM-DD` in the device's own zone with no
   Date→string round-trip. `toISOString().slice(0,10)` is the wrong answer and is the
   single most common way this bug ships.
3. Every Server Action that writes a dated row takes `logDate: IsoDate` as a **required
   parameter**. No Server Action may call `new Date()` to decide what day it is. Enforce
   with a lint rule or a code-review checklist item.
4. For defence in depth, store the user's IANA zone once (`profiles.timezone`, seeded from
   `Intl.DateTimeFormat().resolvedOptions().timeZone`) so server-side defaults can use
   `(now() AT TIME ZONE profiles.timezone)::date`.

**Warning signs:**
- Any `new Date()` inside `app/**` server code or `lib/**` that isn't `"use client"`.
- Any `.toISOString()` followed by `slice(0, 10)` or `split("T")[0]`.
- A log entered after dinner appears under tomorrow when you reload in the morning.
- Hydration warnings on any element rendering a date.

**Phase to address:** Date/week foundation phase — before any logging feature. This must be
a dedicated, tested module, not something absorbed into the first feature.

---

### P2: `new Date("2026-01-05")` is UTC midnight — the universal off-by-one

**What goes wrong:**
Postgres `date` columns come back from PostgREST as plain strings (`"2026-01-05"`).
`new Date("2026-01-05")` parses that as **midnight UTC**, so `.getDate()` returns `4` and
`.getDay()` returns the wrong weekday for anyone west of Greenwich. Mondays render as
Sundays. A Monday `week_start` displays as the previous Sunday. Week grids are shifted by
one column.

**Why it happens:**
This is spec behaviour: date-only ISO strings parse as UTC, date-time strings without an
offset parse as local. PostgREST deliberately returns date/time types as JSON strings
([postgrest-js#572](https://github.com/supabase/postgrest-js/issues/572)) and does not hand
back `Date` objects, so every read is an opportunity to re-introduce the bug.

**How to avoid:**
1. **Calendar days never become `Date` objects.** Treat them as opaque branded strings end
   to end:
   ```ts
   // lib/date/types.ts
   export type IsoDate = string & { readonly __brand: "IsoDate" };
   export const isoDate = (s: string): IsoDate => {
     if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error(`Not an IsoDate: ${s}`);
     return s as IsoDate;
   };
   ```
   TypeScript strict mode then makes it a compile error to pass a raw string where a date
   is expected, and a `Date` can never silently stand in.
2. Do calendar arithmetic **in Postgres**, where `date + 6` and `date_trunc('week', d)` are
   DST-proof by construction and have no timezone surface at all.
3. If you must format for display, parse explicitly — never via `new Date(str)`:
   ```ts
   const [y, m, d] = iso.split("-").map(Number);
   const localNoon = new Date(y, m - 1, d, 12); // noon, never a DST boundary
   ```
   Noon rather than midnight means a one-hour DST shift can't flip the day.
4. Ban `date-fns-tz`/`TZDate` for calendar-day work. date-fns has a documented history of
   dropping UTC offsets in exactly these functions
   ([#3875](https://github.com/date-fns/date-fns/issues/3875),
   [#2133](https://github.com/date-fns/date-fns/issues/2133),
   [#4369](https://github.com/date-fns/date-fns/issues/4369),
   [@date-fns/tz#13](https://github.com/date-fns/tz/issues/13) — hour shift when
   constructing `TZDate` on a DST transition date).

**Warning signs:**
- `new Date(` applied to anything that came out of Supabase.
- A date column typed as `Date` anywhere in generated or hand-written types.
- The Monday column of the week view labelled "Sun".
- Different weekday labels on laptop vs phone, or in CI vs local.

**Phase to address:** Date/week foundation phase, alongside P1. The branded type must exist
before the first table is queried.

---

### P3: Monday is a per-call option you will forget

**What goes wrong:**
`startOfWeek(d)` in date-fns defaults to **Sunday** (`weekStartsOn: 0`). You pass
`{ weekStartsOn: 1 }` in three places and forget it in the fourth. Now one screen thinks
the week starts Monday and another thinks Sunday — a silent one-day shift that produces
*plausible but wrong* numbers rather than a crash. `week_start` rows get written with two
different conventions and the data is permanently ambiguous.
([date-fns#2725](https://github.com/date-fns/date-fns/issues/2725) is this complaint.)

A second trap: using **ISO week number** as the key. `getISOWeek` plus year looks like a
natural primary key and is a trap — 2025-12-29 is ISO `2026-W01`, so `(year, week)` pairs
break across year boundaries and sort wrong.

**How to avoid:**
1. One source of truth, enforced structurally rather than by discipline. Prefer the SQL
   side, where Monday is not optional:
   ```sql
   -- date_trunc('week', ...) in Postgres is ALWAYS Monday (ISO 8601). No flag to forget.
   create or replace function week_start_of(d date) returns date
     language sql immutable parallel safe as $$ select date_trunc('week', d)::date $$;
   ```
2. Make `day_logs.week_start` a **generated column**, so it is physically impossible to
   write a row whose week disagrees with its date:
   ```sql
   week_start date generated always as (date_trunc('week', log_date)::date) stored
   ```
3. If a TS equivalent is needed, `lib/date/week.ts` is the **only** file in the repo
   allowed to contain the literal `weekStartsOn`. Add a CI grep that fails the build if
   `weekStartsOn` appears anywhere else.
4. Key weeks on `week_start date`, never `(iso_year, iso_week)`. CLAUDE.md already mandates
   this — the generated column is what makes it true rather than aspirational.
5. Range queries use half-open intervals: `week_start >= $a and week_start < $b`. Never
   `BETWEEN` on anything that might become a timestamp.

**Warning signs:**
- More than one occurrence of `weekStartsOn` / `startOfWeek` / `startOfISOWeek` in the repo.
- Any `week_start` value in the database whose `extract(dow from week_start)` is not `1`.
  Add this as a `CHECK` constraint and the problem becomes unrepresentable:
  ```sql
  check (extract(isodow from week_start) = 1)
  ```
- A week summary whose day count is 6 or 8.

**Phase to address:** Schema phase (generated column + CHECK) and date foundation phase.

---

### P4: Supabase public signup is ON by default — your "single-user" app isn't

**What goes wrong:**
The project is explicitly "single-user by design, no public signup", so no signup UI gets
built. But Supabase Auth's signup endpoint stays open regardless of your UI. The anon key
is public (it ships in the client bundle by design), so anyone who views source can
`POST /auth/v1/signup` or call `signInWithOtp` with their own email and get a real account
with a real `auth.uid()`. RLS then dutifully gives them their own empty-but-valid
workspace inside your health-data app.

**Why it happens:**
"Removing the Sign Up button from the frontend" feels like disabling signup. It isn't —
"a direct POST to /auth/v1/signup returns HTTP 200 and creates an account… The sign-up API
stays open until you close it, and anyone who has your public key can call it." For magic
links specifically, `signInWithOtp` **defaults to `shouldCreateUser: true`** and doubles as
the signup method.

**How to avoid:**
1. Dashboard → Authentication → Sign In / Providers → turn **off** "Allow new users to
   sign up". This covers OAuth sign-ins too, not just email.
2. **Order matters — chicken and egg.** Sign in once with your own Google account *first*
   so the user row exists, *then* disable signups. Disabling first locks you out of your
   own app and you will reach for the admin API to dig out.
3. Pass `shouldCreateUser: false` on every `signInWithOtp` call as belt-and-braces. Expect
   and handle `AuthApiError: Signups not allowed for otp`
   ([supabase#13066](https://github.com/supabase/supabase/issues/13066)) — that is the
   *correct* response to a stranger, and your UI should show a neutral "check your email"
   rather than confirming the address doesn't exist.
4. Add a hard allowlist as the second gate — a `CHECK` on an `allowed_emails` table or an
   auth hook — so that even a re-enabled signup toggle can't create a usable account.
5. Record the expected user count. A trivial `select count(*) from auth.users` check in the
   keep-alive cron that alerts if it's ever > 1 is five lines and closes the loop.

**Warning signs:**
- `curl -X POST "$SUPABASE_URL/auth/v1/signup" -H "apikey: $ANON_KEY" -d '{"email":"x@y.z","password":"..."}'` returns 200. **Run this. It is a one-line test for the single most serious security hole in this project's design.**
- Supabase dashboard → Authentication → Users shows more than one row.

**Phase to address:** Auth phase. This is an acceptance criterion, not a polish item — the
curl above belongs in the phase's verification checklist.

---

### P5: Supabase pauses your project after 7 idle days, and does not auto-resume

**What goes wrong:**
You put the deployed URL on your portfolio/CV. Nobody visits for eight days. Supabase
pauses the project. A recruiter clicks the link and gets a broken app. Nothing wakes it up
automatically — **"Supabase does not resume a project on a connection: someone has to press
the button in the dashboard or call the restore API."** Measured restore times are around
**185–201 seconds** to first working query. The whole point of the portfolio piece fails
silently at the worst possible moment.

**Why it happens:**
Official policy: "We may pause applications on the Free Plan that exhibit low activity in a
7-day period to save on server resources." Activity means real database/API traffic, not
dashboard logins. A personal tool you use daily is fine; a portfolio link that sits idle
between recruiter visits is the exact failure profile.

**How to avoid:**
1. **Vercel Cron keep-alive.** Hobby permits **one cron job per project at daily
   granularity** — daily is comfortably inside the 7-day window.
   ```json
   // vercel.json
   { "crons": [{ "path": "/api/keep-alive", "schedule": "0 7 * * *" }] }
   ```
   The route must perform a genuine Postgres round-trip, not just boot the function:
   ```ts
   // app/api/keep-alive/route.ts
   export async function GET(req: Request) {
     if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
       return new Response("Unauthorized", { status: 401 });
     }
     const supabase = createAdminClient();
     const { error } = await supabase.from("keep_alive").upsert({ id: 1, pinged_at: new Date().toISOString() });
     return Response.json({ ok: !error });
   }
   ```
   A dedicated single-row `keep_alive` table with RLS enabled and **no policies** (so only
   service_role can touch it) keeps it out of the app's data model.
   Reference implementation: [travisvn/supabase-pause-prevention](https://github.com/travisvn/supabase-pause-prevention).
2. Set `CRON_SECRET` in Vercel env — unauthenticated cron routes are public URLs.
3. **Belt and braces:** add a free uptime monitor (UptimeRobot / BetterStack free tier)
   hitting the same endpoint every 5 minutes. Vercel cron on Hobby is explicitly
   best-effort ("at any point within the scheduled hour") and a single missed day is
   recoverable, but a silently-disabled cron plus an eight-day gap is not.
4. Verify the cron actually fired at least twice before relying on it. Vercel → project →
   Cron Jobs shows last execution.
5. Keep the paused-project restore window in mind as the backstop: paused projects stay
   restorable for up to a year, so this is embarrassment rather than data loss.

**Warning signs:**
- Vercel Cron Jobs tab shows "Never run" or a last-run older than 48 hours.
- Supabase emails "your project will be paused" (sent roughly a week ahead).
- `/api/keep-alive` returns `{ ok: false }`.

**Phase to address:** Deploy/infrastructure phase — ship the keep-alive with the *first*
production deploy, not as a later hardening task. The clock starts the day you deploy.

---

### P6: Magic link is dead on arrival — default SMTP only emails your own org

**What goes wrong:**
Two separate, compounding failures:

(a) **Delivery.** Supabase's built-in email service *refuses* to deliver to addresses that
aren't on the project's team: **"Unless you configure a custom SMTP server for your
project, Supabase Auth will refuse to deliver messages to addresses that are not part of
the project's team."** If your login email differs at all from your Supabase account email
— a `+alias`, a different personal domain, the Gmail you actually read — magic links
silently never arrive. No error in the client; `signInWithOtp` resolves successfully.

(b) **Rate limit.** The built-in provider sends **2 messages per hour, project-wide, on
every plan**, shared across signups, invites, magic links and password resets. You will
burn both within five minutes of testing the login flow, then be locked out of your own app
for an hour — in the middle of the auth phase, when you're iterating fastest. The error is
`over_email_send_rate_limit`.

Supabase is explicit that the default service is "best-effort only and intended for
non-production use cases."

**How to avoid:**
1. **Make Google OAuth the primary path and ship it first.** OAuth sends no email, has no
   rate limit, and is one tap on a phone — strictly better for the stated gym use case.
   Magic link should be the fallback, not the thing you build first.
2. If magic link ships at all, configure custom SMTP on day one. Resend's free tier
   (3,000/month, 100/day) needs no credit card and is about ten minutes of setup. Enabling
   custom SMTP also raises the auth limit from 2/hour to a configurable 30/hour.
3. Until SMTP is configured, confirm the login email is *byte-identical* to your Supabase
   organisation member email.
4. Prefer the **6-digit OTP code** over the clickable link for a phone-first app — it is
   immune to P7 (link prefetch), immune to redirect-URL misconfiguration (P8), and easier
   to use one-handed than switching to the mail app and back.
5. Never let an auth-email failure surface as a generic toast. Surface
   `over_email_send_rate_limit` as "too many attempts, wait an hour" explicitly, or you
   will spend that hour debugging your own code.

**Warning signs:**
- Magic link works for your email but you never tested a second address.
- `signInWithOtp` returns no error but no email arrives.
- `over_email_send_rate_limit` during testing.
- Auth → Emails → SMTP Settings shows custom SMTP disabled.

**Phase to address:** Auth phase. Decide OAuth-first vs magic-link-first during planning,
not mid-build.

---

### P7: Email scanners consume your one-time magic links before you click

**What goes wrong:**
The magic link reports "expired or invalid" on the **first** click. Outlook/Hotmail Safe
Links and corporate mail scanners prefetch every URL in an inbound message to scan it; that
GET consumes the single-use token. The user never gets a working link and there is no way
to tell from the error that a scanner, not the user, used it.

**Why it happens:**
The default Supabase magic-link flow verifies the token on **page load** of the callback
route. Anything that performs a GET — scanner, antivirus, link preview, Slack unfurl — is
indistinguishable from a real click.

**How to avoid:**
Split load from verification. The callback page reads `token_hash` and `type` from the
query string and **verifies nothing on render**; it displays a "Confirm sign-in" button.
`verifyOtp` runs only on an explicit user gesture:
```tsx
// app/auth/confirm/page.tsx — reads params, verifies nothing on load
"use client";
export default function Confirm({ searchParams }: { searchParams: { token_hash?: string; type?: string } }) {
  const confirm = async () => {
    await supabase.auth.verifyOtp({
      token_hash: searchParams.token_hash!,
      type: searchParams.type as EmailOtpType,
    });
    router.replace("/");
  };
  return <Button size="lg" onClick={confirm}>Confirm sign-in</Button>;
}
```
A scanner that merely loads the page leaves the token untouched. Also offer the 6-digit OTP
code as a fallback — a code cannot be pre-consumed by a link scanner.

Microsoft has reportedly improved Safe Links' one-time-token detection, but relying on a
third party's heuristic for your only login path is not a plan, and Safe Links is not the
only scanner in the world.

**Warning signs:**
- First click says expired; requesting a new link and clicking fast sometimes works.
- Auth logs show a `verifyOtp` success from a datacentre IP/user-agent seconds after send.
- The callback route verifies in a Server Component body or a `GET` route handler.

**Phase to address:** Auth phase, if magic link ships at all. Choosing OAuth-first (P6)
makes this moot.

---

### P8: `@supabase/ssr` cookie plumbing — random sign-outs that look like flakiness

**What goes wrong:**
You get signed out at apparently random intervals, or the session works on the laptop and
not the phone, or `PGRST301 JWT expired` appears after an hour. It presents as flakiness
rather than a bug, which is the worst possible failure mode for a solo developer with no
reviewer: you shrug, refresh, and ship it.

**Why it happens:**
Four distinct, officially-documented traps, every one of which is easy to hit:

| Trap | Official wording |
|---|---|
| New response object loses Supabase's `Set-Cookie` headers | "If this is not done, you may be causing the browser and server to go out of sync and terminate the user's session prematurely!" |
| Code running between `createServerClient` and the auth call | "Do not run code between createServerClient and supabase.auth.getClaims(). A simple mistake could make it very hard to debug issues with users being randomly logged out." |
| Concurrent refreshes trip reuse-detection | "A reuse attempt that matches neither exception revokes the whole session. This is hard to trace, because it looks like users being randomly signed out at random rather than an error in your code." |
| Trusting `getSession()` server-side | "Never trust `supabase.auth.getSession()` inside server code… It reads the session out of the cookie without revalidating it." / "Anyone can forge the session cookie." |

Plus a version trap that will bite on the next major upgrade: **Next.js 16 renamed
`middleware.ts` to `proxy.ts`, and "On Next.js 15 and earlier, a `proxy.ts` file is never
called, so sessions never refresh and users get signed out."** The project pins Next.js 15,
so `middleware.ts` is correct *today* — write that reason down next to the file, because
the failure on upgrade is total and silent.

Finally: the deprecated-package trap. `@supabase/auth-helpers-nextjs` is deprecated and
consolidated into `@supabase/ssr`, but it still installs cleanly and a large fraction of
tutorials and AI-generated code still reference it. Mixing the two produces two
cookie-writing code paths.

**How to avoid:**
1. Copy the current official `middleware.ts` **verbatim** from the Supabase Next.js
   server-side auth guide. Do not refactor it for elegance. Add a comment: "Mirror of
   Supabase's reference implementation — resist the urge to tidy."
2. The middleware must return the exact `supabaseResponse` object, with cookies copied if
   you construct a new response. Never `return NextResponse.next()` fresh.
3. Authenticate with `getClaims()` (verifies the JWT signature) or `getUser()` (round-trips
   to the Auth server). `getSession()` is for client components only.
4. Pin `@supabase/ssr` and add a CI check that fails if `@supabase/auth-helpers-*` appears
   in `package.json` or any import. This specifically defends against AI-generated code
   reaching for the stale pattern.
5. Call refresh in exactly one place (the middleware). Nowhere else.
6. Set `Cache-Control: private, no-store` on authenticated responses — "If your app uses
   ISR or is deployed behind a CDN, a cached response might carry another user's session
   cookie." Single-user today, but this is the one caching bug that is a *breach* rather
   than a glitch.

**Warning signs:**
- `middleware.ts` has any statement between `createServerClient(...)` and the auth call.
- Any `NextResponse.next()` / `NextResponse.redirect()` constructed without copying
  Supabase's cookies.
- `getSession()` imported in a Server Component or Server Action.
- Signed out after roughly an hour of idling (access-token lifetime) — that is "refresh
  never ran", not "session expired".

**Phase to address:** Auth phase. The middleware is load-bearing; treat it as config, not
code to own.

---

### P9: OAuth redirects you to `localhost` from production

**What goes wrong:**
You deploy, tap "Sign in with Google" on your phone, complete the Google consent screen,
and land on `http://localhost:3000/...` — which your phone cannot reach. Or preview
deployments bounce to production. The auth flow is broken in exactly the environment you
can't easily debug.

**Why it happens:**
A new Supabase project ships with **Site URL = `http://localhost:3000`**, and Site URL is
the fallback whenever `redirectTo` is absent *or not allowlisted*. A non-allowlisted
`redirectTo` doesn't error — it silently falls back. Vercel preview deployments compound
this: every preview gets a fresh random hostname that will never be in a static allowlist.

**How to avoid:**
1. Set **Site URL** to the production origin before the first production login attempt.
2. Allowlist with wildcards, per Supabase's own Vercel guidance:
   - `http://localhost:3000/**`
   - `https://*-<your-vercel-scope>.vercel.app/**`
   - `https://your-domain.com/**`
3. Compute `redirectTo` from the running origin rather than hardcoding, so local, preview
   and production each resolve correctly:
   ```ts
   const origin =
     process.env.NEXT_PUBLIC_SITE_URL ??
     (process.env.NEXT_PUBLIC_VERCEL_URL && `https://${process.env.NEXT_PUBLIC_VERCEL_URL}`) ??
     "http://localhost:3000";
   await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${origin}/auth/callback` } });
   ```
4. Google Cloud Console has a **separate** allowlist. The Authorized redirect URI there must
   be `https://<project-ref>.supabase.co/auth/v1/callback` — Supabase's callback, not
   yours. Getting this wrong yields Google's `redirect_uri_mismatch`, which at least fails
   loudly.
5. If you add a custom domain later, you must revisit Site URL, the Supabase allowlist, and
   `NEXT_PUBLIC_SITE_URL`. Note it in the phase that adds the domain.

**Warning signs:**
- Supabase → Authentication → URL Configuration still shows `localhost:3000` as Site URL.
- Auth works on desktop localhost and nowhere else.
- Google returns `redirect_uri_mismatch`.

**Phase to address:** Auth phase; re-verified in the deploy phase and again if a custom
domain is added.

---

### P10: RLS failures are silent — your app looks empty, not broken

**What goes wrong:**
A missing or wrong policy doesn't error. Postgres RLS **filters** rows, so a blocked read
returns `200 OK` with `[]`. The weekly view renders its empty state. You conclude the data
didn't save, go hunting in the write path, and burn an afternoon — the write was fine, the
read is being filtered.

The nastier variant: an `INSERT` policy exists but the `WITH CHECK` clause is missing or
wrong, so the row is written with a `user_id` that doesn't match `auth.uid()`. The write
succeeds, returns no error, and the row is **invisible forever**. You have a growing table
of orphaned health data that no query will ever return.

**Why it happens:**
It's deliberate: raising an error would leak the existence of hidden rows. "Not having any
RLS policy will not error — it is silent on selects and will return empty array with no
error." And critically: **the SQL editor runs as superuser and bypasses RLS**, so
"it works in the dashboard" tells you nothing. That single fact is responsible for most of
the wasted debugging time in this class of bug.

**How to avoid:**
1. **Make the orphan row unrepresentable.** Column default plus NOT NULL plus a matching
   `WITH CHECK` means you cannot write a row you cannot read:
   ```sql
   user_id uuid not null default auth.uid() references auth.users(id) on delete cascade
   ```
   ```sql
   create policy "own rows" on day_logs for all to authenticated
     using ((select auth.uid()) = user_id)
     with check ((select auth.uid()) = user_id);
   ```
   The `with check` half is the one that gets omitted. `for all` without it is an
   open door for writes.
2. **Test RLS with pgTAP, in CI.** This is the automated gate that replaces the missing
   reviewer:
   ```bash
   supabase test new rls_day_logs      # creates supabase/tests/database/rls_day_logs.test.sql
   supabase test db                    # runs in CI on every push
   ```
   Assert allow **and** deny for select/insert/update/delete, as `anon` and as
   `authenticated`, impersonating via `set local role` /
   [`supabase-test-helpers`](https://github.com/usebasejump/supabase-test-helpers)
   (`tests.create_supabase_user()`, `tests.authenticate_as()`, `tests.rls_enabled()`).
   Sanity-check the harness by deliberately breaking one policy and confirming a test goes
   red — a green suite that passes for the wrong reason is worse than none.
3. **Views bypass RLS by default.** A `weekly_summary` view created by a migration is owned
   by `postgres` and runs with *its* permissions, not the caller's. Supabase's linter flags
   this as `security_definer_view` (lint 0010) and classifies it as an **error**. Any view
   in an exposed schema must be created `with (security_invoker = on)`. Highly likely to
   bite here, because a weekly-rollup view is the obvious way to build the core screen.
4. Run **Supabase Advisors → Security** after every migration. It catches "RLS disabled in
   public" and the view bypass for free. Add it to the per-phase checklist.
5. In dev, make silence loud. Wrap reads in a typed helper that distinguishes
   "authenticated, zero rows" from "not authenticated":
   ```ts
   if (rows.length === 0 && process.env.NODE_ENV !== "production") {
     console.warn("[rls] empty result for day_logs — verify session and policy", { userId });
   }
   ```

**Warning signs:**
- A query returns rows in the SQL editor but `[]` in the app. That is the signature; stop
  debugging the write path.
- An insert returns no error but `select` afterwards finds nothing.
- `select count(*) from day_logs where user_id is distinct from <your uid>` returns > 0.
- Any `create policy ... for all` or `for insert` without a `with check`.
- `supabase/tests/` is empty.

**Phase to address:** Schema + RLS phase. pgTAP tests are a deliverable of that phase, not
a stretch goal — CLAUDE.md makes the automated gates load-bearing, and this is the gate
that matters most.

---

### P11: "I logged it but the page still shows the old number"

**What goes wrong:**
You log tonight's sleep, the form clears, and the weekly summary above it still shows
yesterday's total. You reload — now it's right. This is the most-reported App Router
complaint and it will make a daily-use app feel broken in the exact moment that matters.

**Why it happens:**
`revalidatePath()` invalidates server caches but **"does not clear the Router Cache in the
same request"** — the browser keeps serving its cached RSC payload for the current route.
Next.js 15 helps (default `staleTime` for dynamic page segments dropped from 30s to **0**,
and `fetch` is no longer cached by default), but the in-session payload for the route
you're already on is still the stale one.

**How to avoid:**
1. Every mutating Server Action ends with `revalidatePath()` on the affected route.
   `revalidatePath` purges both the Router Cache entry and the Data Cache for the matched
   segment; `revalidateTag` only touches the Data Cache.
2. Make it structural — one wrapper, used everywhere, so "forgot to revalidate" cannot be a
   per-action mistake:
   ```ts
   // lib/actions/mutate.ts
   export function mutation<A extends unknown[], R>(
     paths: string[],
     fn: (...a: A) => Promise<R>,
   ) {
     return async (...a: A): Promise<R> => {
       const user = await requireUser();          // P12: auth lives here
       const r = await fn(...a);
       for (const p of paths) revalidatePath(p);
       return r;
     };
   }
   ```
3. Use `useOptimistic` for the daily log forms. At the gym on a slow connection, waiting for
   a round-trip to see your own tap register is the difference between "fast app" and
   "broken app". Optimistic UI also masks the residual revalidation lag entirely.
4. Pair with `useFormStatus`/`useActionState` so the button disables during submit —
   otherwise double-tapping a slow button creates two cardio sessions (and P16 means the
   DB may happily accept both).
5. Where the mutation and the display are on different routes, `router.refresh()` on the
   client after the action resolves is the escape hatch.

**Warning signs:**
- Any `"use server"` function that writes and has no `revalidatePath`.
- Values update on hard reload but not after submit.
- Charts on the trends page lag the weekly page by one entry.

**Phase to address:** First logging feature. Build the `mutation` wrapper in that phase;
retrofitting revalidation across a dozen actions later is tedious and easy to do
incompletely.

---

### P12: Server Actions are public POST endpoints

**What goes wrong:**
Every `"use server"` export is an HTTP endpoint anyone can call with any payload. A page
that checks auth before rendering a form does **not** protect the action that form submits:
"A page-level authentication check does not extend to the Server Actions defined within
it." Middleware doesn't either — `CVE-2025-29927` was a header-spoofing bypass that
removed middleware-only auth entirely.

For this project the exposure is bounded (RLS is the real backstop, and there's one user),
but "RLS will catch it" fails the moment you write a Server Action that uses the
service-role client — at which point you have an unauthenticated write endpoint into your
health data.

**How to avoid:**
1. Auth check inside every action, next to the data. The `mutation` wrapper in P11 is where
   it lives — one place, impossible to forget.
2. Zod-parse every action input. Actions receive `FormData` and arbitrary serialised
   arguments from the network; TypeScript types are erased at the boundary and `strict: true`
   gives you exactly zero protection there. `sleep_hours: 1e9` or `calories: -500` is a
   trivially-sent payload.
3. Mirror validation as database `CHECK` constraints — `sleep_hours between 0 and 24`,
   `calories_burned >= 0`, `grams >= 0`. Two independent gates, one of which cannot be
   bypassed by any client.
4. **The service-role key must never be importable from a client component.** Keep it in a
   `lib/supabase/admin.ts` with `import "server-only"` at the top, never prefix it
   `NEXT_PUBLIC_`, and add a CI step that greps the build output for the key's prefix. On
   Hobby the only legitimate use is the keep-alive cron (P5).
5. Set `experimental.serverActions.allowedOrigins` to your known hosts.

**Warning signs:**
- A `"use server"` function with no `auth` call in its body or wrapper.
- Raw `formData.get("hours")` coerced with `Number()` and used directly.
- `SUPABASE_SERVICE_ROLE_KEY` referenced in any file without `import "server-only"`.
- No `CHECK` constraints on numeric log columns.

**Phase to address:** First logging feature (the wrapper), and schema phase (the CHECKs).

---

### P13: `.nvmrc` does not pin Vercel's Node — and Vercel now defaults to 26.x

**What goes wrong:**
CLAUDE.md says "Node 24 LTS (see `.nvmrc`)" and PROJECT.md explicitly cites this as the
defence against "a works-locally-breaks-on-deploy class of bug". **Vercel does not read
`.nvmrc`.** Its docs list only two mechanisms: the project setting and
`engines.node` in `package.json`. As of 2026-10-29 the docs state: **"New Vercel projects
use the latest available Node.js LTS version (26.x) by default."** Available majors are
26.x (default), 24.x, 22.x.

So the project ships believing it's pinned to 24 while actually building and running on 26 —
the exact bug the pin was created to prevent, with the added irony that the stated
mitigation is the thing giving false confidence.

**How to avoid:**
1. Add to `package.json` — this overrides the dashboard setting and lives in version control:
   ```json
   { "engines": { "node": "24.x" } }
   ```
2. Keep `.nvmrc` for `nvm`/local/CI. The two must agree; a CI step comparing them is three
   lines of shell.
3. Verify once after the first deploy: log `process.version` from a route handler, or run
   `node -v` in the build command and read the build log.
4. Note that Vercel rolls minors/patches automatically and "the exact minor version can
   differ between the build and the function runtime" — pin the major only, don't chase
   exact versions.

**Warning signs:**
- No `engines` field in `package.json`.
- Build log Node version ≠ `.nvmrc` contents.
- A dependency works locally and throws at runtime on Vercel (or vice versa).

**Phase to address:** Scaffolding phase. One line, verified once, closes it permanently.

---

## Moderate Pitfalls

### P14: Recharts, SSR, and theme-switching

Three distinct failure modes, all largely pre-solved **if you use shadcn's `chart`
component rather than raw Recharts**:

- **Hydration mismatch / zero-size charts.** Recharts derives SVG dimensions from the DOM;
  on the server there is no DOM, so it renders at a default or at zero and React reports a
  mismatch. shadcn's `ChartContainer` ships `"use client"` plus
  `initialDimension={{ width: 320, height: 200 }}` passed to `ResponsiveContainer` —
  explicitly added to fix SSR/hydration. Raw Recharts needs
  `dynamic(() => import("./chart"), { ssr: false })` plus a skeleton placeholder.
- **`ResponsiveContainer` collapsing to zero height.** It measures its parent; a parent
  with no intrinsic height measures zero and the chart vanishes. `ChartContainer` defaults
  to `aspect-video` for this reason. If you override the class, you must supply a height.
  On a 390px phone, 16:9 gives a ~219px-tall chart — adequate for a 7-bar weekly chart,
  cramped for multi-week trends. Override to `aspect-[4/3]` or an explicit `h-64` on mobile.
  Recharts 3 also logs a spurious width/height `-1` warning when inheriting parent size
  ([recharts#6716](https://github.com/recharts/recharts/issues/6716)) — noise, not a bug.
- **Charts not recolouring on theme switch.** The fix is to never read the theme in JS.
  shadcn's `ChartStyle` injects per-chart CSS custom properties scoped by a `.dark`
  selector, so colours flip with the class and no React re-render is involved. Reference
  colours as `var(--chart-1)` — **not** `hsl(var(--chart-1))`, which was the Tailwind v3
  pattern and is wrong under v4/Recharts 3.
- **Recharts 3 type churn.** v3 rewrote many TS types and removed props from public types;
  `strict: true` turns this into build failures. Use `TooltipProps<ValueType, NameType>`,
  not `ComponentProps`. Install `recharts@latest` so it matches the current shadcn chart,
  and add both with `npx shadcn@latest add chart` rather than hand-wiring
  ([shadcn-ui/ui#8486](https://github.com/shadcn-ui/ui/pull/8486),
  [#7669](https://github.com/shadcn-ui/ui/issues/7669)).
- **Don't fight the dark-mode selectors.** `ChartContainer` recolours grid/axis via
  attribute selectors keyed on Recharts' default `stroke='#ccc'`. Set a custom
  `stroke` on `<CartesianGrid>` and those overrides stop matching, giving you light-grey
  gridlines on a dark background. Recharts 3.10 moved tick text outside
  `.recharts-cartesian-axis-tick`, so the `fill-muted-foreground` selector may need
  updating — **verify axis label contrast in dark mode visually**, it is the single most
  likely dark-theme defect.

**Phase to address:** Charts/trends phase. Add `chart` via the shadcn CLI and verify both
themes on a real phone.

---

### P15: shadcn's default tap targets are too small for a one-handed gym app

**What goes wrong:**
PROJECT.md calls for "large tap targets, minimum taps per log… one-handed, possibly in poor
light". shadcn's defaults are desktop-tuned and will quietly undercut that requirement:

| Component | Default | Apple HIG minimum |
|---|---|---|
| `Button` size `default` | `h-9` = **36px** | 44×44pt |
| `Button` size `lg` | `h-10` = **40px** | 44×44pt |
| `Button` size `icon` | `size-9` = **36px** | 44×44pt |
| `Input` | `h-9` = **36px** | 44×44pt |

Every primary control is 36–40px. It looks fine in the desktop browser and feels bad in the
gym, which is the opposite of what this project optimises for.

**The good news:** shadcn already solved the iOS zoom problem for you. `Input` is
`text-base … md:text-sm` — 16px on mobile, 14px from `md` up. That is precisely the
documented fix ("there is no supported way to keep a computed font-size below 16px and stop
the focus zoom"). **Do not "fix" this by setting `text-sm` on inputs** — that reintroduces
iOS's zoom-on-focus, which does not zoom back out on blur, leaving the layout wrecked
mid-workout.

**How to avoid:**
1. In the design-system phase, extend the `Button` variants with a `touch` size
   (`h-11 min-w-11`, i.e. 44px) and make it the default for the logging forms. Override
   `Input` to `h-11` on mobile.
2. Never apply `text-sm` to an `input`, `select`, or `textarea`.
3. Add `inputMode="decimal"` to sleep-hours (fractional) and `inputMode="numeric"` with
   `pattern="[0-9]*"` to calories and macro grams. `type="number"` alone gives you spinner
   arrows you don't want and inconsistent mobile keyboards. Without `inputMode`, logging
   calories means switching keyboard planes.
4. Handle safe areas for standalone PWA mode: `viewport-fit=cover` plus
   `pb-[env(safe-area-inset-bottom)]` on any bottom-anchored action bar. Without it, the
   primary "Save" button sits under the iPhone home indicator in standalone mode — where it
   looks fine in Safari with its browser chrome and is unreachable once installed.
5. Verify at 390px in a real phone browser **and** in installed standalone mode. They are
   different environments.

**Phase to address:** Design-system / scaffolding phase — before the first form is built.
Retrofitting sizes across a built UI is exactly the kind of half-done change a solo dev
leaves at 80%.

---

### P16: Duplicate daily rows, and the upsert that won't

**What goes wrong:**
Nothing stops two `day_logs` rows for the same date, or two sleep entries for the same
night. The weekly view double-counts, or shows whichever row `order by` happened to return.
Then `upsert()` fails with **"there is no unique or exclusion constraint matching the ON
CONFLICT specification"** because `onConflict` requires an actual UNIQUE constraint or
index, and Supabase's upsert defaults to the primary key.

Worse ordering: you build the feature, accumulate duplicate rows, then try to add the
constraint and `ALTER TABLE` rejects it because duplicates already exist. Now you need a
dedup migration on live data.

**How to avoid:**
1. Add the uniqueness **with the table**, not later:
   ```sql
   create table day_logs (
     ...,
     unique (user_id, log_date)
   );
   create table weekly_targets (
     ...,
     unique (user_id, week_start, day_type)   -- training / rest
   );
   -- cardio_sessions intentionally has NO date uniqueness: multiple per day is a requirement
   ```
2. `onConflict` names the columns exactly: `.upsert(row, { onConflict: "user_id,log_date" })`.
3. `cardio_sessions` is the deliberate exception — which is why P11's submit-button
   disabling matters. It is the one table where a double-tap creates a real duplicate that
   no constraint will catch, and "calories burned" silently doubles.
4. Write the sleep-night convention into a column comment, because it is genuinely
   ambiguous and you will misread your own data in three months:
   ```sql
   comment on column day_logs.sleep_hours is
     'Hours slept during the night ENDING on the morning of log_date.';
   ```

**Phase to address:** Schema phase.

---

### P17: Service worker ships a stale app shell; "my update never ships"

**What goes wrong:**
You deploy a fix, open the installed PWA on your phone, and see the old version. Possibly
for days. By default "the existing service worker keeps running while the new one installs
in the background and waits until all open tabs are closed" — and an installed PWA is
rarely fully closed, so the new worker waits indefinitely. Worse: a cached app shell paired
with a changed API contract produces runtime errors that don't reproduce anywhere else and
that you cannot debug without remote-inspecting an iPhone.

**How to avoid:**
1. Use **Serwist** (`@serwist/next`), not `next-pwa` — `next-pwa` is unmaintained and
   multiple projects have migrated off it. Serwist's own defaults set
   `skipWaiting: true`, `clientsClaim: true`, `navigationPreload: true`.
2. `skipWaiting: true` + `clientsClaim: true` so a new worker activates immediately rather
   than waiting for every tab to close.
3. **Never precache authenticated HTML routes.** Precache the static shell and assets;
   serve `/`, `/week/*` and any Server Action response network-first or network-only. A
   cached authenticated page is a stale-data bug at best and a session bug at worst (see
   the CDN caching warning in P8).
4. Ship PWA **last**. It is a stated requirement but a layer that makes every other bug
   harder to diagnose. The Core Value is "the weekly view showing targets next to what
   actually happened" — the service worker contributes nothing to it and can obscure it.
5. Keep a documented escape hatch for yourself: a settings-screen button that calls
   `registration.unregister()` then `caches.keys().then(ks => ks.forEach(k => caches.delete(k)))`
   and hard-reloads. You will need it, and on iOS there is no DevTools "Unregister" button
   to reach for.

**iOS specifics worth knowing (and not over-reacting to):**
- The 7-day script-writable-storage eviction **does not apply to home-screen web apps** —
  installed PWAs run in a durable context exempt from the cap. The 7-day rule is for Safari
  tabs. Since this app's state lives in Postgres rather than local storage, it is a
  non-issue either way.
- Cache Storage is capped around 50MB for PWAs. Irrelevant here unless you precache
  aggressively.
- Standalone mode has no browser chrome: **no back button**. Any flow that relies on
  browser-back is a dead end once installed. Every screen needs an in-app route out.
  This is the iOS PWA quirk most likely to actually affect this app.
- `navigator.storage.persist()` is available to request eviction protection under storage
  pressure, if you ever add offline queueing.

**Phase to address:** Final phase. Explicitly after the weekly view and charts work.

---

### P18: `next-themes` hydration, and the theme flash

**What goes wrong:**
Hydration errors on `<html>`, or a flash of the wrong theme on load — the latter being
genuinely unpleasant if you open the app at 6am in a dark room and get a full-brightness
white flash. "Dark mode is the most common source of hydration errors in real apps."

**Why it happens:**
`next-themes` injects an inline script that sets the class on `<html>` before React
hydrates, so server HTML (no class) and client DOM (class present) legitimately differ.

**How to avoid:**
1. `<html lang="en" suppressHydrationWarning>` in `app/layout.tsx`. Required, not optional —
   and it only works one level deep, so it must be on `<html>` itself, not a wrapper.
2. `<ThemeProvider attribute="class" defaultTheme="system" enableSystem>`.
3. Any component that branches on `resolvedTheme` (a sun/moon toggle icon) needs a
   `mounted` guard — the server does not know the theme, so `resolvedTheme` is `undefined`
   during SSR and the icons mismatch.
4. Under Tailwind v4, `@custom-variant dark (&:where(.dark, .dark *));` in `globals.css` —
   the v3 `darkMode: "class"` config key no longer applies.
5. Audit dark-mode contrast on **chart** elements specifically (P14). Tailwind/shadcn
   tokens handle the UI; Recharts internals do not inherit them automatically.

**Phase to address:** Scaffolding / design-system phase.

---

### P19: Server-rendered timestamps that hydrate differently

Separate from P1: even once "today" is correct, rendering a `timestamptz` with
`toLocaleString()` produces the Vercel region's formatting on the server and the device's in
the browser, and React flags the mismatch. "Methods like `toLocaleString()` use the timezone
and language of whatever machine runs it."

**How to avoid:** render instants in a client component, or format with an explicit
`timeZone` passed from the client, or — simplest and best here — avoid rendering wall-clock
times at all. This app needs calendar days; `created_at` timestamps have no place in the UI.

**Phase to address:** Date foundation phase (as a rule), enforced in review.

---

## Minor / Low-Probability

### P20: RLS performance — `auth.uid()` evaluated per row

A bare `auth.uid()` in a policy is re-evaluated for every scanned row; wrapping it as
`(select auth.uid())` makes the planner hoist it into an InitPlan evaluated once per
statement. Supabase's own benchmark cites 179ms → 9ms.

**Irrelevant at this project's scale** — a single user generating ~365 day rows a year will
never notice. Include it anyway because it costs one character pair, the Supabase
Performance Advisor flags it as a warning, and a portfolio reviewer looking at your
migrations will notice whether you knew. Write policies as `(select auth.uid()) = user_id`
from the first migration; retrofitting across every policy later is pure busywork.

### P21: Vercel Hobby limits — mostly non-binding here

Verified Hobby allowances: **100GB bandwidth/month**, **1M function invocations/month**,
**4 hours active CPU**, **360 GB-hours function memory**, **300s max function duration**,
**cron at daily granularity (1 per project)**.

None of these bite a single-user app. The only two that matter:
- **Cron granularity** — daily is the finest available, which is fine for a 7-day pause
  window (P5) but leaves no margin if a run is skipped. Hence the backup uptime monitor.
- **The commercial-use rule** — Hobby prohibits commercial use. A personal tool that
  doubles as a portfolio piece is fine; if it ever takes a payment, the plan is wrong (and
  payments are already Out of Scope).

### P22: DST and sleep hours

On the two DST-transition nights per year, wall-clock sleep duration and actual sleep
duration differ by an hour. Since sleep is entered as a number rather than derived from
bed/wake timestamps, this cannot produce a bug — it just makes two data points slightly
untruthful. Noted so it isn't mistaken for a bug when the trend chart shows an outlier.
**This is a strong argument for keeping sleep as `numeric(3,1)` and never "upgrading" it to
bed/wake `timestamptz`**, which would import the entire DST problem for no benefit.

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Raw `new Date()` / `toISOString().slice(0,10)` instead of a branded `IsoDate` module | Saves an afternoon of foundation work | Off-by-one bugs scattered across every screen; data written on wrong dates needs a repair migration; the bugs are *plausible* so they ship | **Never.** This is the project's #1 risk. |
| Deriving `week_start` in TS instead of a generated column | No migration thinking up front | Two conventions coexist in the data; weekly rollups silently wrong; unfixable retroactively without knowing which rows used which | **Never.** The generated column is 1 line. |
| `revalidatePath` sprinkled per-action instead of a `mutation()` wrapper | Faster first feature | One forgotten call = one screen that lies about your data; no compiler help finding it | Only for genuinely read-only actions |
| Skipping pgTAP RLS tests ("there's only one user") | Saves half a day | The *silent* failure modes (P10) stay undetectable; the single automated gate that substitutes for a reviewer is missing on the security-critical layer | **Never** — PROJECT.md makes gates load-bearing by design |
| Default Supabase SMTP in production | Zero setup | 2 emails/hour, project-wide, and refuses non-org addresses. Locks you out of your own app during the phase you're iterating fastest | Acceptable *only* if OAuth is the sole real login path and magic link is explicitly dev-only |
| Raw Recharts instead of `npx shadcn@latest add chart` | Fewer files | You re-solve SSR dimensions, per-theme CSS variables, and Recharts 3 types yourself, less well | Only if a chart type shadcn doesn't wrap is required |
| Shipping without the keep-alive cron | One fewer moving part | Portfolio link is dead on day 8 and needs a manual dashboard click plus ~3 minutes to revive | **Never** past the first production deploy |
| `.nvmrc` as the only Node pin | Looks pinned | It isn't. Vercel builds on 26.x and you believe it's 24 | **Never** — add `engines.node` |
| Trusting middleware alone for auth on Server Actions | Less boilerplate | Actions are public POST endpoints; CVE-2025-29927 already demonstrated middleware-only auth collapsing | **Never** |
| Overriding shadcn `Input` to `text-sm` for visual tightness | Prettier desktop | iOS zooms on focus and never zooms back; layout wrecked mid-workout, on the device this app exists for | **Never** on mobile breakpoints |

---

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| Supabase Auth (project config) | Leaving "Allow new users to sign up" on for a single-user app | Sign in once to create your user, *then* disable. Verify with a raw `curl` to `/auth/v1/signup`. |
| Supabase Auth (redirects) | Site URL left at `localhost:3000`; non-allowlisted `redirectTo` silently falls back to it | Set Site URL to production; allowlist `http://localhost:3000/**` and `https://*-<scope>.vercel.app/**`; derive `redirectTo` from `NEXT_PUBLIC_VERCEL_URL` |
| Google OAuth | Putting your app's callback in Google Cloud Console | Google's Authorized redirect URI is `https://<ref>.supabase.co/auth/v1/callback` |
| Supabase email | Assuming the built-in service sends to anyone | It refuses non-team addresses and caps at 2/hour. Configure custom SMTP (Resend free tier) or go OAuth-only |
| `@supabase/ssr` | Using `@supabase/auth-helpers-nextjs` (deprecated), or mixing both | `@supabase/ssr` only. CI-fail on `auth-helpers` imports — AI-generated code reaches for the old pattern |
| `@supabase/ssr` middleware | Returning a fresh `NextResponse` and losing `Set-Cookie`; code between client creation and `getClaims()` | Copy the official middleware verbatim; return the exact `supabaseResponse` |
| Supabase (authz) | `getSession()` server-side | `getClaims()` (verifies signature) or `getUser()` (round-trips). Forged cookies pass `getSession()` |
| PostgREST | Treating `date` responses as `Date` objects | They are `YYYY-MM-DD` strings. Keep them strings. |
| Supabase (upsert) | `onConflict` on columns with no UNIQUE constraint | Declare the constraint in the create-table migration, before data exists |
| Supabase (views) | `create view weekly_summary as ...` | `create view ... with (security_invoker = on)`. Otherwise RLS is bypassed (lint `security_definer_view`, severity: error) |
| Supabase (migrations) | Dashboard-only schema edits | Migrations in `supabase/migrations/`, applied via CLI. Otherwise local, CI and prod diverge and pgTAP tests run against a schema that doesn't match prod |
| Vercel (runtime) | Relying on `.nvmrc` | `engines.node: "24.x"` in `package.json` |
| Vercel (cron) | Unauthenticated cron route; expecting sub-daily on Hobby | `CRON_SECRET` bearer check; daily is the floor on Hobby |
| Recharts 3 | `hsl(var(--chart-1))`; `ComponentProps` for tooltip types | `var(--chart-1)`; `TooltipProps<ValueType, NameType>` |
| Next.js 16 (future) | Assuming `middleware.ts` keeps working | Next 16 renamed it to `proxy.ts`, and a `proxy.ts` on Next 15 is **never called** — sessions silently stop refreshing. Note this next to the file. |

---

## Performance Traps

Genuinely minor for a one-user app with hundreds of rows. Listed for completeness and
because a portfolio reviewer may look.

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| N+1 across a week (7 day-queries + 7 cardio-queries) | Weekly view slow on mobile network; 14 round-trips | One query per table with `.in("log_date", days)` or `.gte/.lt` on `week_start`, assembled in a typed `lib/` helper | Noticeable immediately on 4G at the gym — the trip latency, not the DB, is the cost |
| Bare `auth.uid()` in policies | Supabase Performance Advisor warning | `(select auth.uid())` from the first migration | ~10k+ rows. Won't happen here. |
| Missing index on `(user_id, log_date)` | Seq scans | The `unique (user_id, log_date)` constraint from P16 creates the index for free | Never, at this scale |
| Full history loaded for the trends chart | Slow trends page; large RSC payload | `limit` to a rolling 12/26 weeks with a "show more" | ~2 years of daily data |
| Recharts bundle size | Slow first paint on mobile | shadcn `chart` is already `"use client"` and code-split by route; keep it off the weekly-view route | Immediately on 4G — relevant because Core Value is the weekly view, which must not pay for charts it doesn't render |

---

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| Public signup left enabled on a "single-user" app | Strangers create real accounts inside a health-data app; your claim of "no obligation to hold other people's health data" becomes false | Disable "Allow new users to sign up"; `shouldCreateUser: false`; verify with `curl` |
| New table shipped without RLS | Health data readable by anyone with the anon key (which is public by design) | CLAUDE.md already calls this a bug. Enforce with a pgTAP `tests.rls_enabled()` assertion listing every expected table, plus Supabase Security Advisor each phase |
| `for all` / `for insert` policy with no `with check` | Writes land with the wrong `user_id`; rows become permanently invisible; no error raised | Always pair `using` and `with check`. Add `user_id uuid not null default auth.uid()` |
| View created without `security_invoker` | RLS bypassed entirely by the one object most likely to back the weekly-summary screen | `with (security_invoker = on)`; heed lint `security_definer_view` (severity: error) |
| Service-role key in a client-importable module, or prefixed `NEXT_PUBLIC_` | Total database compromise — service_role bypasses all RLS | `import "server-only"`; never `NEXT_PUBLIC_`; grep the build output in CI |
| Server Action with no auth check | Unauthenticated writes; with a service-role client, unauthenticated writes that bypass RLS | Auth check in the shared `mutation()` wrapper; `allowedOrigins` configured |
| Authenticated HTML cached by a CDN | "A cached response might carry another user's session cookie" | `Cache-Control: private, no-store` on authenticated responses; no ISR on authed routes |
| Magic-link callback verifying on GET | Email scanners consume the token; DoS of your own login | Verify only on explicit user click; offer the OTP code |
| Health data in logs / error reports | Sleep, weight-adjacent, and training data in third-party log retention | Log IDs and dates, never values. `console.log(row)` in a Server Action goes straight to Vercel logs. |

---

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| Date picker required for every log | Extra taps at the gym; the stated goal is ~2 taps | Default to client-computed today (P1); offer "yesterday" as a one-tap alternative, since evening workouts get logged next morning |
| `type="number"` without `inputMode` | Wrong keyboard plane; spinner arrows; one-handed entry becomes two-handed | `inputMode="decimal"` for sleep hours, `inputMode="numeric"` + `pattern="[0-9]*"` for calories/grams |
| `text-sm` on inputs | iOS zooms on focus and does not zoom back out — layout stays broken for the rest of the session | Keep shadcn's `text-base md:text-sm`. Never override downward on mobile. |
| 36px buttons (shadcn default) | Mistaps one-handed in poor light | A 44px `touch` size variant, default for all logging controls |
| Bottom action bar without `env(safe-area-inset-bottom)` | "Save" sits under the iPhone home indicator in standalone mode only — invisible during Safari testing | `viewport-fit=cover` + `pb-[env(safe-area-inset-bottom)]`; test installed, not just in-browser |
| Relying on browser-back | Standalone PWA has no back button; user is stranded and must force-quit | Explicit in-app navigation on every screen |
| Empty state indistinguishable from an RLS failure (P10) | You debug the write path for an hour over a policy typo | Empty state copy that names the week ("No logs yet for 29 Dec – 4 Jan") so you can see *which* week is empty and whether the query even ran |
| No optimistic feedback on submit | At the gym on 4G, a tap seems to do nothing; you tap again; two cardio sessions | `useOptimistic` + `useFormStatus` to disable during submit |
| `week_start` shown as a raw ISO date | You can't tell at a glance which week you're looking at | Render as "29 Dec – 4 Jan" (derived in SQL or from the branded string, never via `new Date`) |
| Charts legible in light, muddy in dark | Trends unreadable in the gym — the exact scenario dark mode was justified by | Verify axis/grid contrast in dark mode on a real phone (P14) |

---

## "Looks Done But Isn't" Checklist

- [ ] **Date handling:** verify a log created at 21:00 local lands on today, not tomorrow. Set the dev machine's TZ to `America/Los_Angeles` and re-run the suite — `TZ=America/Los_Angeles npm test` is the single highest-value test command in this project. Also run with `TZ=Pacific/Kiritimati` (UTC+14) to catch the opposite sign.
- [ ] **Week start:** `select count(*) from day_logs where extract(isodow from week_start) <> 1` returns 0. Spot-check a date in the first week of January, which is where ISO-week assumptions break.
- [ ] **Auth, single-user:** `curl -X POST "$SUPABASE_URL/auth/v1/signup" -H "apikey: $ANON_KEY" ...` is rejected. `select count(*) from auth.users` = 1.
- [ ] **RLS:** `supabase test db` passes with at least one allow-case and one deny-case per table, and you have confirmed a deliberately-broken policy turns a test red.
- [ ] **RLS on views:** Supabase Advisors → Security reports zero `security_definer_view` and zero "RLS disabled in public".
- [ ] **Insert/read symmetry:** every table has both `using` and `with check`; `user_id` is `not null default auth.uid()`.
- [ ] **Stale data:** log an entry and confirm the summary above the form updates *without* a reload.
- [ ] **Session durability:** sign in, leave the tab idle 90 minutes (past access-token expiry), interact — still signed in, no `PGRST301`.
- [ ] **Auth across environments:** OAuth completes on localhost, on a Vercel preview URL, and on production. Preview is the one that's never tested.
- [ ] **Keep-alive:** Vercel Cron Jobs shows ≥2 successful executions. `keep_alive.pinged_at` is within 24h.
- [ ] **Node version:** build log / `process.version` reports 24.x, and `engines.node` exists in `package.json`.
- [ ] **Charts:** no hydration warning in console; chart has non-zero height at 390px; colours flip on OS theme change without reload; axis labels readable in dark mode on a real phone.
- [ ] **Mobile forms:** tapping an input does not zoom on a real iPhone; the numeric keyboard appears for calories; buttons are ≥44px.
- [ ] **PWA:** deploy a visible change, reopen the *installed* app, confirm the change appears without reinstalling. Confirm no authenticated HTML is precached.
- [ ] **Standalone mode:** every screen has an in-app route out; nothing depends on browser-back; the bottom action bar clears the home indicator.
- [ ] **Secrets:** `grep -r "service_role\|SERVICE_ROLE" .next/static/` returns nothing.
- [ ] **Duplicates:** `unique (user_id, log_date)` exists; double-tapping Save does not create two cardio sessions.
- [ ] **Validation:** sending `sleep_hours: 99` directly to the Server Action is rejected by both Zod and a DB `CHECK`.

---

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Dates written on the wrong day (P1/P2) | **HIGH** | Identify affected rows by `created_at` vs `log_date` skew, which only works if `created_at` exists — add it to every table from day one *specifically as forensic insurance*. Shift by one day with a migration, verifying against memory. Some data is unrecoverable: you cannot reconstruct which evening sessions were misfiled. **Prevention is the only real answer.** |
| Mixed Sunday/Monday `week_start` (P3) | **HIGH** | If `log_date` is present you can recompute `week_start` for every row. If a table stores only `week_start` (weekly targets, reflections), the convention is genuinely ambiguous and you are guessing. |
| Supabase project paused (P5) | **LOW** | Dashboard → Resume. ~3 minutes to first working query. No data loss within the 1-year window. Then install the cron. |
| Locked out by email rate limit (P6) | **LOW** | Wait an hour, or configure custom SMTP, or sign in via Google OAuth. Last resort: admin API to mint a session. |
| Stranger accounts created (P4) | **LOW–MEDIUM** | Disable signups, delete the users (cascades via `on delete cascade`), audit `auth.audit_log_entries`. Low cost **only if caught quickly** — the longer it runs the more it becomes a disclosure question about a health-data app. |
| Orphaned rows with wrong `user_id` (P10) | **MEDIUM** | `update ... set user_id = '<your uid>' where user_id is distinct from '<uid>'`, run as service_role. Mechanically easy; the hard part is discovering it, which is why the `count(*)` check matters. |
| RLS bypass via a view (P10) | **LOW** | `alter view ... set (security_invoker = on)`. Verify afterward — applying it over a private schema can produce "permission denied for table" and break the view for everyone, so re-test reads immediately. |
| Service-role key leaked to the bundle | **MEDIUM** | Rotate the key in Supabase settings, update Vercel env, redeploy. Rotation is instant; the window of exposure is what it is. |
| Stale service worker stuck on users (P17) | **MEDIUM** | Ship a worker with `skipWaiting`; if clients already cached a broken one, you may need the manual unregister path. On iOS the fallback is deleting and reinstalling the home-screen app. Hence building that escape hatch *before* you need it. |
| Wrong Node major on Vercel (P13) | **LOW** | Add `engines.node`, redeploy. |
| Duplicate rows before the constraint (P16) | **MEDIUM** | Dedup via `delete ... using` keeping the latest `created_at`, then `ALTER TABLE ADD CONSTRAINT`. You must choose which duplicate was "right". |

---

## Pitfall-to-Phase Mapping

Phase names are indicative — map to whatever the roadmap actually calls them.

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| P1 Server "today" is tomorrow | Date/week foundation (**before any feature**) | `TZ=America/Los_Angeles` test suite green; no `new Date()` in server code; manual 21:00 log test |
| P2 `new Date("YYYY-MM-DD")` UTC shift | Date/week foundation | `IsoDate` branded type in place; CI grep for `new Date(` on DB values and for `toISOString().slice` |
| P3 Monday week start | Date foundation + Schema | Generated column + `CHECK (isodow = 1)`; `weekStartsOn` appears in exactly one file |
| P4 Public signup enabled | Auth | `curl` to `/auth/v1/signup` rejected; `auth.users` count = 1 |
| P5 Free-tier pause | Deploy (**with the first prod deploy**) | Vercel Cron shows ≥2 runs; `keep_alive.pinged_at` fresh; backup monitor configured |
| P6 Email delivery + rate limit | Auth | OAuth works; custom SMTP configured or magic link explicitly deferred |
| P7 Link scanners consume tokens | Auth (only if magic link ships) | Callback page verifies on click, not on load |
| P8 `@supabase/ssr` cookie plumbing | Auth | 90-minute idle test; CI-fail on `auth-helpers`; middleware matches the official reference |
| P9 OAuth redirect URLs | Auth, re-checked at Deploy | Login succeeds on localhost, a preview URL, and production |
| P10 Silent RLS failures | Schema + RLS | `supabase test db` green with deny-cases; Security Advisor clean; every policy has `with check` |
| P11 Stale data after write | First logging feature | Summary updates without reload; `mutation()` wrapper exists and is used everywhere |
| P12 Server Actions are public | First logging feature + Schema | Auth in the wrapper; Zod schemas; DB `CHECK` constraints |
| P13 `.nvmrc` doesn't pin Vercel | Scaffolding | `engines.node: "24.x"`; build log confirms 24.x |
| P14 Recharts SSR/theme | Charts/trends | No hydration warning; non-zero height at 390px; theme flip without reload; dark-mode contrast verified on device |
| P15 Tap targets / iOS zoom | Design system (**before the first form**) | 44px `touch` variant exists; no zoom on real-device focus; `inputMode` on every numeric field |
| P16 Duplicate rows / upsert | Schema | `unique` constraints in the create-table migration; `onConflict` matches |
| P17 Stale service worker | Final phase | Deploy a visible change, confirm it appears in the installed app; no authed HTML precached |
| P18 Theme hydration/flash | Scaffolding | `suppressHydrationWarning` on `<html>`; no flash on cold load; `mounted` guard on the toggle |
| P19 Server-rendered timestamps | Date foundation | No wall-clock times rendered server-side |
| P20 RLS perf | Schema | `(select auth.uid())` in all policies; Performance Advisor clean |
| P21 Hobby limits | Deploy | Cron confirmed daily; backup monitor in place |

---

## Solo-Developer Gates

PROJECT.md states the automated gates are "load-bearing rather than optional". These are
the ones that actually catch the failure modes above, in rough order of value per unit of
effort. Everything here is a *mechanical* gate — a human checklist you have to remember is
the thing that fails when there is no reviewer.

1. **`supabase test db` (pgTAP) in CI.** The only thing that catches P10's silent failures.
   Must include deny-cases and must have been proven to fail. Highest value by a distance.
2. **`TZ=America/Los_Angeles npm test` as the default test command**, not an afterthought.
   Running tests in UTC guarantees P1 and P2 survive to production. Add a second CI job at
   `TZ=Pacific/Kiritimati`.
3. **`tsc --noEmit` on every commit.** With `strict: true` and branded `IsoDate`, the
   compiler becomes the reviewer for the entire date-handling surface — this is what turns
   P2 from a discipline problem into a compile error.
4. **CI greps as cheap custom lints.** Each is 2–3 lines of shell and each closes a
   documented pitfall permanently:
   - `@supabase/auth-helpers` in deps or imports → fail (P8; AI code reaches for it)
   - `weekStartsOn` outside `lib/date/week.ts` → fail (P3)
   - `.toISOString()` followed by `slice`/`split` → fail (P1)
   - `service_role` or `SERVICE_ROLE` in `.next/static/` → fail (security)
   - `engines.node` missing or disagreeing with `.nvmrc` → fail (P13)
5. **Supabase Advisors (Security + Performance) reviewed each phase.** Free, catches the
   view bypass (P10) and missing RLS, zero setup.
6. **Migrations only — no dashboard schema edits.** Without this, local, CI and production
   schemas diverge and your pgTAP suite tests a schema that doesn't exist in prod, which is
   worse than not testing.
7. **A real-device pass per UI phase.** Desktop Chrome responsive mode does not reproduce
   iOS zoom (P15), safe areas (P15), standalone back-button absence (P17), or dark-mode
   chart contrast (P14). Four of this document's pitfalls are invisible without a phone in
   your hand.
8. **One deliberate end-to-end run per phase on the deployed preview**, not just localhost.
   P9 (preview redirect URLs) and P13 (Node version) exist only in deployed environments.
9. **A "half-finished" ledger.** Scope drift with no pushback is the stated solo risk, and
   it manifests as a feature that is 80% done and silently excluded from testing. Keep a
   one-line-per-item list in `.planning/` of anything started and not finished, and refuse
   to open a new phase while it has entries. Combined with "phases small enough to spec,
   build and verify in one sitting", this is the structural defence.

**What these gates do *not* catch,** and therefore what deserves a deliberate manual pass:
whether the numbers are *right*. Every automated gate above verifies that the code does
what it says. None verifies that Tuesday's cardio shows up under Tuesday. **Once a week,
compare what the app says against what you remember doing.** That is the only test for P1
and P3 that exists, and it is the one that would have caught the bug.

---

## Sources

**Official documentation (HIGH confidence)**
- [Supabase — Server-Side Auth with Next.js](https://supabase.com/docs/guides/auth/server-side/nextjs) — middleware requirements, cookie-copying warning, `getClaims()` vs `getSession()`, "do not run code between createServerClient and getClaims", refresh-token reuse revocation, CDN cache warning, Next.js 16 `proxy.ts` rename
- [Supabase — Custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) — "will refuse to deliver messages to addresses that are not part of the project's team"; "2 messages per hour"; non-production disclaimer
- [Supabase — Auth Rate Limits](https://supabase.com/docs/guides/auth/rate-limits) — 2 emails/hour on every plan
- [Supabase — Production Checklist](https://supabase.com/docs/guides/platform/going-into-prod) — "We may pause applications on the Free Plan that exhibit low activity in a 7-day period"
- [Supabase — Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls) — Site URL fallback behaviour, Vercel wildcard patterns, `NEXT_PUBLIC_VERCEL_URL`
- [Supabase — Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Supabase — Passwordless email sign-in](https://supabase.com/docs/guides/auth/auth-email-passwordless) — `shouldCreateUser` defaults to true
- [Supabase — Migrating from auth-helpers to @supabase/ssr](https://supabase.com/docs/guides/troubleshooting/how-to-migrate-from-supabase-auth-helpers-to-ssr-package-5NRunM)
- [Vercel — Supported Node.js Versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions) (updated 2026-10-29) — default 26.x; available 26/24/22; only project settings and `engines.node` are read
- [Vercel — Node.js Runtime](https://vercel.com/docs/functions/runtimes/node-js)
- [Next.js — Server Actions and Mutations](https://nextjs.org/docs/app/guides/server-actions)
- [Next.js 15 release notes](https://nextjs.org/blog/next-15) — Client Router Cache default `staleTime: 0`; `fetch` uncached by default

**Primary source inspection (HIGH confidence)**
- shadcn/ui registry, fetched 2026-12-29: `input.json` (`text-base … md:text-sm`, `h-9`), `button.json` (`default: h-9`, `lg: h-10`, `icon: size-9`), `chart.json` (`"use client"`, `initialDimension {320,200}`, `.dark`-scoped `ChartStyle`, `aspect-video`, `[stroke='#ccc']` override selectors)

**Reported issues and PRs (HIGH confidence for the issue existing)**
- [postgrest-js#572](https://github.com/supabase/postgrest-js/issues/572) / [#201](https://github.com/supabase/postgrest-js/issues/201) — date/time returned as JSON strings
- [supabase#13066](https://github.com/supabase/supabase/issues/13066) — "Signups not allowed for otp" with `shouldCreateUser: false`
- [supabase discussions #26798](https://github.com/orgs/supabase/discussions/26798) — "Can't fetch rows, returns empty array"
- [supabase discussions #28927](https://github.com/orgs/supabase/discussions/28927) / [#3721](https://github.com/orgs/supabase/discussions/3721) / [#9106](https://github.com/orgs/supabase/discussions/9106) — upsert and composite-unique constraint failures
- [date-fns#3875](https://github.com/date-fns/date-fns/issues/3875) — `getISOWeek` wrong with UTC `Z` input
- [date-fns#2133](https://github.com/date-fns/date-fns/issues/2133), [#2725](https://github.com/date-fns/date-fns/issues/2725), [#489](https://github.com/date-fns/date-fns/issues/489), [#4369](https://github.com/date-fns/date-fns/issues/4369) — offset dropped, Sunday default, DST-gap parse shift
- [@date-fns/tz#13](https://github.com/date-fns/tz/issues/13) — `TZDate` hour shift on DST transition dates
- [recharts#6716](https://github.com/recharts/recharts/issues/6716) — `ResponsiveContainer` spurious `-1` warning
- [shadcn-ui/ui#8486](https://github.com/shadcn-ui/ui/pull/8486) (chart → Recharts v3, `initialDimension`) / [#7669](https://github.com/shadcn-ui/ui/issues/7669) / [#9892](https://github.com/shadcn-ui/ui/issues/9892)
- [vercel/next.js#24815](https://github.com/vercel/next.js/discussions/24815) — server timezone offset incorrect
- [vercel/next.js#86538](https://github.com/vercel/next.js/discussions/86538) — App Router cache staleness
- [travisvn/supabase-pause-prevention](https://github.com/travisvn/supabase-pause-prevention) — keep-alive reference implementation
- [usebasejump/supabase-test-helpers](https://github.com/usebasejump/supabase-test-helpers) — `create_supabase_user`, `authenticate_as`, `rls_enabled`

**Community write-ups, cross-verified across multiple independent sources (MEDIUM confidence)**
- Magic-link prefetch consumption by Outlook Safe Links and corporate scanners; confirm-button and OTP-fallback mitigations
- Supabase `security_definer_view` (lint 0010) view RLS bypass and the `security_invoker = on` fix, including the "permission denied" caveat when applied over a private schema
- `(select auth.uid())` InitPlan hoisting (Supabase-cited benchmark 179ms → 9ms)
- Paused-project restore times of 185–201 seconds; no auto-resume on connection; 1-year restore window
- iOS Safari 7-day script-writable-storage eviction and the home-screen-web-app exemption; ~50MB Cache Storage cap
- iOS zoom-on-focus below a computed 16px with no supported workaround
- Server Actions as unauthenticated public POST endpoints; CVE-2025-29927 middleware-auth bypass
- Vercel Hobby allowances: 100GB bandwidth, 1M invocations, 4h active CPU, 360 GB-hours, 300s max duration, daily cron granularity, 1 cron per project on free
- Serwist as the maintained successor to the unmaintained `next-pwa`; `skipWaiting`/`clientsClaim` defaults
- `next-themes` requiring `suppressHydrationWarning` on `<html>` (one level deep only) and `mounted` guards on theme-dependent renders

**Gaps / lower confidence**
- Exact Vercel Hobby cron execution reliability is self-reported as best-effort; the backup uptime monitor recommendation is defensive rather than evidence-driven.
- Whether a read-only query counts as sufficient "activity" to prevent Supabase pausing is not documented precisely; the reference implementation supports both read and write, and the recommendation here (a small upsert) is the conservative choice.
- Microsoft's reported Safe Links improvement around one-time tokens is vendor-side and unverified against current behaviour; do not depend on it.

---
*Pitfalls research for: single-user weekly fitness planner/tracker PWA on Next.js 15 + Supabase + Vercel Hobby*
*Researched: 2026-12-29*
