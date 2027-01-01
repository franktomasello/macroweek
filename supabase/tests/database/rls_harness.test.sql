-- The owner-only policy every user table copies, on a fixture that exists only
-- inside this transaction. Copy the table block and the assertions.
begin;
select plan(6);

create table public.rls_probe (
  id int primary key,
  user_id uuid not null default auth.uid()
);
alter table public.rls_probe enable row level security;
create policy own_rows on public.rls_probe for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
-- New tables are not granted to the API roles, so the grant is explicit.
grant select, insert, update, delete on public.rls_probe to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
insert into public.rls_probe (id) values (1);
select isnt_empty('select 1 from public.rls_probe', 'owner sees own row');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select is_empty('select 1 from public.rls_probe', 'other user sees nothing');

-- The other user writes, then the owner looks. No `where` and no `returning`:
-- either one also applies the select policy, which would hide a too-wide update
-- or delete policy. The update takes the row for itself, which passes
-- `with check`.
update public.rls_probe set user_id = auth.uid();
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select isnt_empty('select 1 from public.rls_probe', 'other user updates nothing');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
delete from public.rls_probe;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select isnt_empty('select 1 from public.rls_probe', 'other user deletes nothing');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}';
select throws_ok(
  $$insert into public.rls_probe (id, user_id)
    values (3, '00000000-0000-0000-0000-00000000000a')$$,
  '42501', null, 'cannot forge the owner on insert'
);

set local role anon;
select throws_ok('select * from public.rls_probe', '42501', null, 'anon cannot read the probe');

reset role;
select * from finish();
rollback;
