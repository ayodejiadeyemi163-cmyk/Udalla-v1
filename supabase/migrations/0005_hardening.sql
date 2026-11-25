-- Hardening: append only audit log, shared rate limiter, document scan state.

-- Audit log is append only. The trigger blocks update and delete for every
-- role, including the service role.
create or replace function public.block_audit_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'audit_log is append only';
end;
$$;

drop trigger if exists audit_log_append_only on public.audit_log;
create trigger audit_log_append_only
  before update or delete on public.audit_log
  for each row execute function public.block_audit_mutation();

-- Atomic shared rate limit counter. Called with the service role only.
create or replace function public.consume_rate_limit(
  p_key text,
  p_window_seconds integer,
  p_limit integer
)
returns table (allowed boolean, remaining integer, retry_after integer)
language plpgsql
security definer
as $$
declare
  v_count integer;
  v_start timestamptz;
begin
  insert into public.rate_limits(key, window_start, count)
  values (p_key, now(), 1)
  on conflict (key) do update set
    count = case
      when public.rate_limits.window_start < now() - make_interval(secs => p_window_seconds)
        then 1
      else public.rate_limits.count + 1
    end,
    window_start = case
      when public.rate_limits.window_start < now() - make_interval(secs => p_window_seconds)
        then now()
      else public.rate_limits.window_start
    end
  returning public.rate_limits.count, public.rate_limits.window_start
  into v_count, v_start;

  return query select
    v_count <= p_limit,
    greatest(p_limit - v_count, 0),
    greatest(
      ceil(extract(epoch from (v_start + make_interval(secs => p_window_seconds) - now())))::integer,
      0
    );
end;
$$;

revoke all on function public.consume_rate_limit(text, integer, integer) from public;
revoke all on function public.consume_rate_limit(text, integer, integer) from anon;
revoke all on function public.consume_rate_limit(text, integer, integer) from authenticated;

-- Documents stay pending until a scanner marks them clean.
alter table public.documents
  add column if not exists scan_status text not null default 'pending'
  check (scan_status in ('pending', 'clean', 'infected', 'error'));

-- Website leads carry their own update timestamp.
alter table public.website_leads
  add column if not exists updated_at timestamptz not null default now();
