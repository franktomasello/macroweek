-- The owner-only policy every user table copies, on a fixture that exists only
-- inside this transaction. Copy the table block and the assertions.
begin;
select plan(4);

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
-- The update takes the row for itself, which passes `with check`. A too-wide
-- `using` then returns a row and fails this by name instead of raising.
select is_empty(
  'update public.rls_probe set user_id = auth.uid() returning id',
  'other user updates nothing'
);
select throws_ok(
  $$insert into public.rls_probe (id, user_id)
    values (3, '00000000-0000-0000-0000-00000000000a')$$,
  '42501', null, 'cannot forge the owner on insert'
);

reset role;
select * from finish();
rollback;
