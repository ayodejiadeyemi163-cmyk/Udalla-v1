-- Udalla migrations, in order. Run this file once in the Supabase SQL editor.
-- The individual files in supabase/migrations stay the source of truth.

-- ============================================================
-- supabase/migrations/0001_init.sql
-- ============================================================
-- Udalla schema.
-- Postgres 15+. Run with the Supabase CLI: supabase db push
--
-- Design notes
-- 1. Documents live in a private storage bucket. There are no public URLs.
-- 2. Row level security is enabled on every table. Customers can only read
--    their own rows. Lawyers can only read matters assigned to them.
-- 3. audit_log is append only: no update or delete policy exists for anyone
--    except the service role, and no grant is given to authenticated users.
-- 4. The pricing catalog is authored in src/config/pricing.ts. Admin edits are
--    stored in settings.payload and price_changes keeps the history.

create extension if not exists "pgcrypto";

-- Profiles -------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key,
  email text not null unique,
  name text not null default '',
  role text not null default 'customer' check (role in ('customer', 'lawyer', 'admin')),
  created_at timestamptz not null default now()
);

-- Drafts ---------------------------------------------------------------------
create table if not exists public.drafts (
  id text primary key,
  visitor_id text not null,
  user_id uuid references public.profiles (id) on delete set null,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

-- Orders ---------------------------------------------------------------------
create table if not exists public.orders (
  id uuid primary key,
  reference text not null unique,
  user_id uuid references public.profiles (id) on delete set null,
  guest_email text not null default '',
  country text not null,
  service text not null,
  package_tier text not null check (package_tier in ('starter', 'standard', 'premium')),
  add_ons jsonb not null default '[]'::jsonb,
  currency text not null check (currency in ('GBP', 'USD')),
  package_price integer not null default 0,
  add_ons_total integer not null default 0,
  government_fee integer not null default 0,
  total integer not null default 0,
  status text not null default 'received'
    check (status in ('received', 'in-review', 'name-check', 'filed', 'awaiting-registry', 'completed')),
  timeline jsonb not null default '[]'::jsonb,
  business jsonb not null default '{}'::jsonb,
  people jsonb not null default '[]'::jsonb,
  consent_at timestamptz,
  payment jsonb not null default '{}'::jsonb,
  assigned_lawyer_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists orders_user_idx on public.orders (user_id, created_at desc);
create index if not exists orders_status_idx on public.orders (status);

-- Documents ------------------------------------------------------------------
create table if not exists public.documents (
  id uuid primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  filename text not null,
  mime text not null,
  size integer not null check (size > 0 and size <= 10485760),
  storage_key text not null unique,
  created_at timestamptz not null default now()
);

create index if not exists documents_order_idx on public.documents (order_id);
create index if not exists documents_user_idx on public.documents (user_id);

-- Compliance matters ---------------------------------------------------------
create table if not exists public.matters (
  id uuid primary key,
  reference text not null unique,
  user_id uuid not null references public.profiles (id) on delete cascade,
  service_slug text not null,
  service_name text not null,
  price integer,
  currency text not null default 'USD' check (currency in ('GBP', 'USD')),
  detail text not null,
  status text not null default 'received'
    check (status in ('received', 'assigned', 'in-progress', 'filed', 'completed')),
  assigned_lawyer_id uuid references public.profiles (id) on delete set null,
  deadline date,
  timeline jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists matters_user_idx on public.matters (user_id);
create index if not exists matters_lawyer_idx on public.matters (assigned_lawyer_id);

-- Messages -------------------------------------------------------------------
create table if not exists public.messages (
  id uuid primary key,
  thread_id text not null,
  author_id uuid not null,
  author_name text not null default '',
  author_role text not null default 'customer' check (author_role in ('customer', 'lawyer', 'admin')),
  body text not null check (char_length(body) between 1 and 4000),
  at timestamptz not null default now()
);

create index if not exists messages_thread_idx on public.messages (thread_id, at);

-- Lawyers --------------------------------------------------------------------
create table if not exists public.lawyers (
  id uuid primary key,
  display_name text not null,
  jurisdiction text not null,
  practice_areas jsonb not null default '[]'::jsonb,
  years integer not null default 0,
  photo_url text not null default '',
  show_name boolean not null default false,
  show_photo boolean not null default false,
  approved boolean not null default false
);

-- Guides and FAQs ------------------------------------------------------------
create table if not exists public.guides (
  slug text primary key,
  title text not null,
  excerpt text not null default '',
  country text not null default 'all',
  reading_minutes integer not null default 4,
  published_at date not null default current_date,
  body jsonb not null default '[]'::jsonb
);

create table if not exists public.faqs (
  id text primary key,
  question text not null,
  answer text not null,
  sort_order integer not null default 0
);

-- Leads ----------------------------------------------------------------------
create table if not exists public.leads (
  id uuid primary key,
  name text not null,
  email text not null,
  whatsapp text not null default '',
  business text not null default '',
  project_type text not null default '',
  budget text not null default '',
  timeline text not null default '',
  consent boolean not null default false,
  created_at timestamptz not null default now()
);

-- Reviews --------------------------------------------------------------------
create table if not exists public.reviews (
  id uuid primary key,
  name text not null,
  country text not null default '',
  body text not null,
  approved boolean not null default false,
  created_at timestamptz not null default now()
);

-- Settings and price history -------------------------------------------------
create table if not exists public.settings (
  id text primary key,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.price_changes (
  id uuid primary key,
  scope text not null check (scope in ('package', 'government', 'compliance', 'website')),
  key text not null,
  label text not null,
  previous text not null default '',
  next text not null default '',
  changed_by text not null default '',
  at timestamptz not null default now()
);

-- Append only audit log ------------------------------------------------------
create table if not exists public.audit_log (
  id uuid primary key,
  actor_id text not null,
  action text not null,
  target text not null,
  at timestamptz not null default now(),
  meta jsonb not null default '{}'::jsonb
);

create index if not exists audit_at_idx on public.audit_log (at desc);

-- Email outbox ---------------------------------------------------------------
create table if not exists public.emails (
  id uuid primary key,
  "to" text not null,
  subject text not null,
  body text not null default '',
  template text not null default '',
  at timestamptz not null default now()
);

-- Rate limits ----------------------------------------------------------------
-- Shared counter for a multi instance deployment. The app increments this with
-- an atomic upsert per key and window.
create table if not exists public.rate_limits (
  key text primary key,
  window_start timestamptz not null,
  count integer not null default 0
);

-- Row level security ---------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.drafts enable row level security;
alter table public.orders enable row level security;
alter table public.documents enable row level security;
alter table public.matters enable row level security;
alter table public.messages enable row level security;
alter table public.lawyers enable row level security;
alter table public.guides enable row level security;
alter table public.faqs enable row level security;
alter table public.leads enable row level security;
alter table public.reviews enable row level security;
alter table public.settings enable row level security;
alter table public.price_changes enable row level security;
alter table public.audit_log enable row level security;
alter table public.emails enable row level security;
alter table public.rate_limits enable row level security;

create policy "profiles read own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles update own" on public.profiles
  for update using (auth.uid() = id);

create policy "drafts are owner only" on public.drafts
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "orders read own" on public.orders
  for select using (user_id = auth.uid());
create policy "orders insert own" on public.orders
  for insert with check (user_id = auth.uid());

create policy "documents read own" on public.documents
  for select using (user_id = auth.uid());
create policy "documents insert own" on public.documents
  for insert with check (user_id = auth.uid());

create policy "matters read own or assigned" on public.matters
  for select using (
    user_id = auth.uid()
    or assigned_lawyer_id = auth.uid()
  );

create policy "messages read by participants" on public.messages
  for select using (
    exists (
      select 1 from public.orders o
      where o.id::text = messages.thread_id and o.user_id = auth.uid()
    )
    or exists (
      select 1 from public.matters m
      where m.id::text = messages.thread_id
        and (m.user_id = auth.uid() or m.assigned_lawyer_id = auth.uid())
    )
  );
create policy "messages insert by participants" on public.messages
  for insert with check (
    author_id = auth.uid()
    and (
      exists (
        select 1 from public.orders o
        where o.id::text = messages.thread_id and o.user_id = auth.uid()
      )
      or exists (
        select 1 from public.matters m
        where m.id::text = messages.thread_id
          and (m.user_id = auth.uid() or m.assigned_lawyer_id = auth.uid())
      )
    )
  );

create policy "approved lawyers are public" on public.lawyers
  for select using (approved = true);

create policy "guides are public" on public.guides
  for select using (true);
create policy "faqs are public" on public.faqs
  for select using (true);
create policy "settings are public" on public.settings
  for select using (true);
create policy "approved reviews are public" on public.reviews
  for select using (approved = true);

-- leads, audit_log, emails, price_changes and rate_limits intentionally have
-- no policies: only the service role can touch them.

-- Storage --------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do nothing;

-- No storage policy is created for the documents bucket. Uploads and signed
-- URLs are created on the server with the service role only, so no browser can
-- read a file directly.

-- ============================================================
-- supabase/migrations/0002_seed.sql
-- ============================================================
-- Seed data.
-- Prices are NOT seeded here. The pricing config in src/config/pricing.ts is the
-- source of truth and admin edits are stored in settings.payload, with every
-- change recorded in price_changes. This file seeds the content that the app
-- reads from the database.

insert into public.settings (id, payload)
values ('site', '{
  "contactEmail": "OWNER_TO_FILL",
  "contactPhone": "OWNER_TO_FILL",
  "whatsappNumber": "OWNER_TO_FILL",
  "lawyerNote": "Lawyers are independent, licensed practitioners engaged through Udalla.",
  "packagePrices": {},
  "governmentFees": {},
  "governmentFeeWaived": [],
  "compliancePrices": {},
  "websiteRanges": {},
  "serviceCopy": {}
}'::jsonb)
on conflict (id) do nothing;

insert into public.faqs (id, question, answer, sort_order) values
  ('faq_1', 'How long does a registration take?',
   'Timing depends on the registry. The state registries set their own dates. Your dashboard shows the current stage at every point.', 1),
  ('faq_2', 'What do the packages include?',
   'Every package includes the filing prepared and submitted by our filing team, your certificate and registration documents, dashboard tracking and compliance alerts. Standard adds tax ID help and a company documents pack. Premium adds priority processing, a registered office or agent for year one and a compliance consultation.', 2),
  ('faq_3', 'Are government fees included in the price?',
   'No. Government fees are shown separately at cost, before you pay, so you can see exactly what goes to the registry. If a fee is waived, the waiver is shown in your total.', 3),
  ('faq_4', 'Can I register a business from outside the country?',
   'Yes. Every US filing is completed online. You do not need to live in the country to own the LLC.', 4),
  ('faq_5', 'Who prepares and files my registration?',
   'Your filing is prepared and submitted by Udalla''s filing team. Licensed partner lawyers handle regulatory compliance, and they do not prepare or file registrations.', 5),
  ('faq_6', 'Can I change my order after I pay?',
   'Before the filing is submitted, yes. Send a message from your dashboard and the team will update the order. After submission, changes depend on the registry and may attract a new government fee.', 6)
on conflict (id) do nothing;

insert into public.guides (slug, title, excerpt, country, reading_minutes, published_at, body) values
  ('delaware-or-wyoming-llc', 'Delaware or Wyoming for your LLC',
   'Two popular states, two different cost profiles. A short guide to picking one on purpose.',
   'united-states', 4, '2026-03-18',
   '["Most non residents forming a US LLC choose Delaware or Wyoming. The right answer depends on what the company is for.", "## Delaware is built for investors", "Delaware has a deep body of company law and courts that investors understand.", "## Wyoming is built for lean ownership", "Wyoming has lower annual costs and does not publish a member list.", "## Both need a registered agent", "A registered agent receives official state mail at a physical address in the state."]'::jsonb)
on conflict (slug) do nothing;

-- ============================================================
-- supabase/migrations/0003_remove_nigeria.sql
-- ============================================================
-- 0003_remove_nigeria.sql
--
-- The site stopped selling Nigerian filings. This migration removes the rows
-- that an earlier database may hold. It is safe to run more than once.
-- Prices live in src/config/pricing.ts, so no price row is edited here.

begin;

-- Message threads attached to removed orders.
delete from public.messages
where thread_id in (
  select id::text from public.orders where country = 'nigeria'
);

-- Documents attached to removed orders.
delete from public.documents
where order_id in (
  select id from public.orders where country = 'nigeria'
);

delete from public.orders where country = 'nigeria';

-- Compliance matters for Nigeria only services.
delete from public.matters
where service_slug in (
  'annual-returns',
  'beneficial-ownership',
  'tax-id',
  'scuml'
)
or service_name ilike '%Nigeria%';

delete from public.messages
where thread_id in (
  select id::text from public.matters where service_name ilike '%Nigeria%'
);

delete from public.guides
where slug = 'register-a-business-name-in-nigeria'
   or country = 'nigeria';

delete from public.faqs
where question ilike '%Nigeria%' or answer ilike '%Nigeria%';

delete from public.lawyers
where jurisdiction = 'Nigeria';

delete from public.reviews
where country = 'nigeria';

commit;

-- ============================================================
-- supabase/migrations/0004_websites.sql
-- ============================================================
-- Website leads and portfolio projects.

create table if not exists public.website_leads (
  id uuid primary key,
  name text not null,
  email text not null,
  whatsapp text not null default '',
  business text not null default '',
  site_type text not null default '',
  budget text not null default '',
  timeline text not null default '',
  consent boolean not null default false,
  marketing_consent boolean not null default false,
  source text not null default 'website',
  utm_source text not null default '',
  utm_medium text not null default '',
  utm_campaign text not null default '',
  country text not null default '',
  status text not null default 'new'
    check (status in ('new', 'contacted', 'quoted', 'won', 'lost')),
  notes text not null default '',
  order_id uuid references public.orders (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists website_leads_status_idx on public.website_leads (status, created_at desc);

create table if not exists public.website_projects (
  id uuid primary key,
  name text not null,
  project_type text not null default '',
  screenshot_url text not null default '',
  link text not null default '',
  sort_order integer not null default 0,
  published boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.website_leads enable row level security;
alter table public.website_projects enable row level security;

-- The public can submit a lead through the server only. No select policy exists,
-- so only the service role reads leads.
create policy "website projects are public"
  on public.website_projects for select using (published = true);

-- ============================================================
-- supabase/migrations/0005_hardening.sql
-- ============================================================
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

-- ============================================================
-- supabase/migrations/0006_session_version.sql
-- ============================================================
-- Session revocation.
--
-- Every profile carries a session_version. A session token records the version
-- it was issued with. When the version in the table no longer matches, every
-- session for that profile is refused.
--
-- Logout increments it, and so does a role change (handled in the store
-- adapter). Changing a role therefore signs the person out everywhere.

alter table public.profiles
  add column if not exists session_version integer not null default 0;

-- Reading the version is part of every signed in request, so the column is
-- served by the primary key lookup already. No index is needed.

-- An infected upload is moved to quarantine/<key> and is never served. The
-- existing scan_status column already defaults to 'pending', which is what a
-- file keeps when no scanner is configured.

-- ============================================================
-- supabase/migrations/0007_remove_uk.sql
-- ============================================================
-- 0007_remove_uk.sql
--
-- Udalla now sells United States filings only. This migration removes the rows
-- that an earlier database may hold for the United Kingdom. It is safe to run
-- more than once. Prices live in src/config/pricing.ts, so no price row is
-- edited here.

begin;

-- Message threads attached to removed orders.
delete from public.messages
where thread_id in (
  select id::text from public.orders where country = 'united-kingdom'
);

-- Documents attached to removed orders.
delete from public.documents
where order_id in (
  select id from public.orders where country = 'united-kingdom'
);

delete from public.orders where country = 'united-kingdom';

-- Compliance matters for services that are no longer sold.
delete from public.matters
where service_slug in (
  'confirmation-statement',
  'uk-registered-office',
  'uk-utr',
  'private-limited-company'
);

delete from public.messages
where thread_id in (
  select id::text from public.matters where service_name ilike '%United Kingdom%'
);

delete from public.guides
where slug = 'register-a-uk-limited-company'
   or country = 'united-kingdom';

delete from public.faqs
where question ilike '%United Kingdom%' or answer ilike '%United Kingdom%';

delete from public.lawyers
where jurisdiction = 'United Kingdom';

delete from public.reviews
where country = 'united-kingdom';

-- Saved onboarding drafts that point at the removed country or service.
delete from public.drafts
where payload::text ilike '%united-kingdom%'
   or payload::text ilike '%private-limited-company%';

commit;

-- ============================================================
-- supabase/migrations/0008_mfa.sql
-- ============================================================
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

-- ============================================================
-- supabase/migrations/0009_storage.sql
-- ============================================================
-- Private document bucket.
--
-- The bucket must never be public: documents are served only through a signed
-- URL that the server creates after an authorisation check. No policy is added
-- on storage.objects, so the anon and authenticated roles get nothing. The app
-- uses the service role on the server.

insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do update set public = false;

