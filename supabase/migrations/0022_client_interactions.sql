-- 0022_client_interactions.sql
-- Adds communication timeline (calls, messengers, meetings, notes) and last_contacted_at / next_follow_up_at on clients

alter table public.clients
  add column if not exists last_contacted_at timestamptz,
  add column if not exists next_follow_up_at timestamptz;

create table if not exists public.client_interactions (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  channel text not null default 'call',
  direction text not null default 'outbound',
  outcome text,
  summary text not null,
  next_follow_up_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_client_interactions_client
  on public.client_interactions (org_id, client_id, created_at desc);

alter table public.client_interactions enable row level security;

drop policy if exists "Org members can manage client interactions" on public.client_interactions;
create policy "Org members can manage client interactions"
  on public.client_interactions
  for all
  to authenticated
  using (
    exists (
      select 1 from public.organization_members m
      where m.org_id = client_interactions.org_id
        and m.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.organization_members m
      where m.org_id = client_interactions.org_id
        and m.user_id = auth.uid()
    )
  );

grant select, insert, update, delete on public.client_interactions to authenticated;

notify pgrst, 'reload schema';
