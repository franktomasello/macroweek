create table public.keep_alive (
  id smallint primary key default 1,
  pinged_at timestamptz not null default now(),
  constraint keep_alive_single_row check (id = 1)
);

alter table public.keep_alive enable row level security;
-- No policies created, deliberately. RLS enabled + zero policies means every
-- query from anon/authenticated roles returns zero rows, silently, with no
-- error. Only service_role (which bypasses RLS entirely) can read or write
-- this table.

revoke all on public.keep_alive from anon, authenticated;

-- service_role has rolbypassrls, but BYPASSRLS does not bypass table-level
-- GRANTs. On this table Supabase's default privileges leave service_role with
-- only Dxtm (truncate/references/trigger/maintain) -- no select/insert/update --
-- so the keep-alive upsert fails with 42501 "permission denied" under every
-- secret key until this grant exists. Verified against the live project, where
-- a local owner-role test could not see it: `postgres` owns the table and holds
-- arwdDxtm, so testing as the owner passes while service_role still fails.
-- Narrowest grant that supports the upsert: no delete.
grant select, insert, update on public.keep_alive to service_role;
