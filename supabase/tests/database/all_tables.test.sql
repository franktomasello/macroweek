-- Every table in public, including the ones no other test was written for: a
-- table without row-level security is open to every role it is granted to.
begin;
select plan(1);

select is_empty(
  $$select relname from pg_class
    where relnamespace = 'public'::regnamespace
      and relkind in ('r', 'p') and not relrowsecurity$$,
  'every public table has row-level security'
);

select * from finish();
rollback;
