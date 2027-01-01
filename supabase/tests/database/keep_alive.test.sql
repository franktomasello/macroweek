-- Who can do what to public.keep_alive, as migration 0001 leaves it.
--
-- Every behaviour assertion runs under `set local role`. The owner holds every
-- privilege, so a test run as the owner can never see 42501. service_role skips
-- row-level security but not table grants.
begin;
select plan(9);

select ok(
  (select relrowsecurity from pg_class where oid = 'public.keep_alive'::regclass),
  'row-level security is enabled'
);
select policies_are('public', 'keep_alive', array[]::name[], 'no policies');
select ok(
  not has_table_privilege('service_role', 'public.keep_alive', 'delete'),
  'service_role has no delete privilege'
);

set local role anon;
select throws_ok('select * from public.keep_alive', '42501', null, 'anon cannot read');
select throws_ok('insert into public.keep_alive (id) values (1)', '42501', null, 'anon cannot insert');

set local role authenticated;
select throws_ok('select * from public.keep_alive', '42501', null, 'authenticated cannot read');
select throws_ok('insert into public.keep_alive (id) values (1)', '42501', null, 'authenticated cannot insert');

set local role service_role;
select lives_ok(
  $$insert into public.keep_alive (id, pinged_at) values (1, now())
    on conflict (id) do update set pinged_at = excluded.pinged_at$$,
  'service_role can upsert'
);
select throws_ok('delete from public.keep_alive', '42501', null, 'service_role cannot delete');

reset role;
select * from finish();
rollback;
