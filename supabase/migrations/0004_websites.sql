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
