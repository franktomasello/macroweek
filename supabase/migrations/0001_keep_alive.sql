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
