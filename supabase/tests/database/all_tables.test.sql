-- Everything in public that could get around row-level security, including what
-- no other test was written for.
begin;
select plan(3);

-- A table without it is open to every role it is granted to.
select is_empty(
  $$select relname from pg_class
    where relnamespace = 'public'::regnamespace
      and relkind in ('r', 'p') and not relrowsecurity$$,
  'every public table has row-level security'
);

-- A view reads with its owner's rights unless it says security_invoker, and a
-- materialized view cannot say it.
select is_empty(
  $$select relname from pg_class
    where relnamespace = 'public'::regnamespace
      and (relkind = 'm' or relkind = 'v' and not coalesce(reloptions, '{}')
        && array['security_invoker=on', 'security_invoker=true'])$$,
  'every public view runs as the person asking'
);

-- The API can call any function in public. One like this belongs in a schema of
-- its own.
select is_empty(
  $$select oid::regprocedure from pg_proc
    where pronamespace = 'public'::regnamespace and prosecdef$$,
  'no public function runs with its owner''s rights'
);

select * from finish();
rollback;
