-- Row level security checks. Run against a test project:
--   psql "$DATABASE_URL" -f supabase/tests/rls.sql
-- The script rolls back, so it leaves no rows behind.

begin;

-- Two synthetic users.
insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'rls-a@example.test'),
  ('00000000-0000-4000-8000-0000000000b2', 'rls-b@example.test')
on conflict (id) do nothing;

insert into public.profiles (id, email, name) values
  ('00000000-0000-4000-8000-0000000000a1', 'rls-a@example.test', 'A'),
  ('00000000-0000-4000-8000-0000000000b2', 'rls-b@example.test', 'B')
on conflict (id) do nothing;

insert into public.orders (
  id, reference, user_id, country, service, package_tier, currency,
  package_price, total, status
) values (
  '00000000-0000-4000-8000-0000000000c3', 'RLS-TEST-1',
  '00000000-0000-4000-8000-0000000000b2', 'united-kingdom',
  'private-limited-company', 'starter', 'GBP', 49, 49, 'received'
) on conflict (id) do nothing;

-- Act as user A.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);

do $$
declare visible integer;
begin
  select count(*) into visible from public.orders;
  if visible <> 0 then
    raise exception 'RLS failed: user A can read % orders that are not theirs', visible;
  end if;
end $$;

do $$
begin
  begin
    insert into public.orders (
      id, reference, user_id, country, service, package_tier, currency,
      package_price, total, status
    ) values (
      '00000000-0000-4000-8000-0000000000d4', 'RLS-TEST-2',
      '00000000-0000-4000-8000-0000000000b2', 'united-kingdom',
      'private-limited-company', 'starter', 'GBP', 49, 49, 'received'
    );
    raise exception 'RLS failed: user A inserted an order for user B';
  exception when insufficient_privilege then
    null;
  end;
end $$;

-- Act as user B.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b2"}', true);

do $$
declare visible integer;
begin
  select count(*) into visible from public.orders;
  if visible <> 1 then
    raise exception 'RLS failed: user B sees % own orders, expected 1', visible;
  end if;
end $$;

-- Anonymous cannot read anything.
reset role;
set local role anon;
select set_config('request.jwt.claims', '{}', true);

do $$
declare visible integer;
begin
  select count(*) into visible from public.orders;
  if visible <> 0 then
    raise exception 'RLS failed: anonymous can read orders';
  end if;
end $$;

reset role;
rollback;
