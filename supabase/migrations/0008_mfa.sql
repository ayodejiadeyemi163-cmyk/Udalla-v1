-- Two factor records and data deletion requests.
--
-- user_mfa holds one row per user. The TOTP secret is encrypted by the app
-- with MFA_ENCRYPTION_KEY before insert, so a database dump alone does not
-- reveal a usable secret. Recovery codes are stored as HMAC hashes.
--
-- deletion_requests records a "delete my data" request until the retention job
-- has processed it. Both tables have RLS on and no policies, so only the
-- service role can read or write them.

create table if not exists public.user_mfa (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  secret_encrypted text not null,
  enabled_at timestamptz,
  recovery_hashes text[] not null default '{}',
  last_step bigint not null default 0,
  failed_attempts integer not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_mfa enable row level security;

create table if not exists public.deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  email text not null,
  requested_at timestamptz not null default now(),
  status text not null default 'open' check (status in ('open', 'done', 'refused')),
  note text,
  completed_at timestamptz
);

alter table public.deletion_requests enable row level security;

create index if not exists deletion_requests_open_idx
  on public.deletion_requests (requested_at)
  where status = 'open';

comment on table public.audit_log is
  'Append only audit log. Personal identifiers are pseudonymised on a completed deletion request.';
