-- 0017_communications_cold_calling.sql
-- Cold Calling / Communications module: campaigns + call leads with Google Maps / CSV sourcing

create table if not exists public.call_campaigns (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  script text,
  kp_template text,
  source_type text not null default 'manual',
  deadline date,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.call_campaigns
  add column if not exists deadline date;

create index if not exists idx_call_campaigns_org
  on public.call_campaigns (org_id, created_at desc);

create table if not exists public.call_leads (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  campaign_id uuid not null references public.call_campaigns(id) on delete cascade,
  company_name text not null,
  contact_person text,
  phone text,
  phone_normalized text,
  address text,
  city text,
  website text,
  google_place_id text,
  rating numeric(2, 1),
  reviews_count integer,
  status text not null default 'new',
  rejection_reason text,
  notes text,
  assigned_to uuid references auth.users(id) on delete set null,
  next_call_at timestamptz,
  last_called_at timestamptz,
  last_called_by uuid references auth.users(id) on delete set null,
  attempts_count integer not null default 0,
  converted_client_id uuid references public.clients(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_call_leads_campaign_status
  on public.call_leads (org_id, campaign_id, status);

create index if not exists idx_call_leads_assigned
  on public.call_leads (org_id, assigned_to, status);

create index if not exists idx_call_leads_phone_norm
  on public.call_leads (org_id, phone_normalized);

alter table public.call_campaigns enable row level security;
alter table public.call_leads enable row level security;

drop policy if exists "Org members manage call_campaigns" on public.call_campaigns;
create policy "Org members manage call_campaigns"
  on public.call_campaigns
  for all
  using (
    org_id in (
      select om.org_id from public.organization_members om
      where om.user_id = auth.uid()
    )
  )
  with check (
    org_id in (
      select om.org_id from public.organization_members om
      where om.user_id = auth.uid()
    )
  );

drop policy if exists "Org members manage call_leads" on public.call_leads;
create policy "Org members manage call_leads"
  on public.call_leads
  for all
  using (
    org_id in (
      select om.org_id from public.organization_members om
      where om.user_id = auth.uid()
    )
  )
  with check (
    org_id in (
      select om.org_id from public.organization_members om
      where om.user_id = auth.uid()
    )
  );

grant select, insert, update, delete on table public.call_campaigns to authenticated, service_role;
grant select, insert, update, delete on table public.call_leads to authenticated, service_role;

notify pgrst, 'reload schema';

notify pgrst, 'reload schema';
