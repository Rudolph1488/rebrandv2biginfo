-- 0023_client_segments_catalog.sql
-- Central DB catalog for client segments / business directions managed in Settings

create table if not exists public.client_segments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  color text not null default '#6366f1',
  position int not null default 0,
  created_at timestamptz not null default now(),
  unique (org_id, name)
);

create index if not exists idx_client_segments_org
  on public.client_segments (org_id, position, name);

alter table public.client_segments enable row level security;

drop policy if exists "Org members can read client segments" on public.client_segments;
create policy "Org members can read client segments"
  on public.client_segments
  for select
  to authenticated
  using (
    exists (
      select 1 from public.organization_members m
      where m.org_id = client_segments.org_id
        and m.user_id = auth.uid()
    )
  );

drop policy if exists "Admins can manage client segments" on public.client_segments;
create policy "Admins can manage client segments"
  on public.client_segments
  for all
  to authenticated
  using (
    exists (
      select 1 from public.organization_members m
      where m.org_id = client_segments.org_id
        and m.user_id = auth.uid()
        and (
          m.role in ('owner', 'admin')
          or coalesce((m.permissions->>'settings')::boolean, false) = true
        )
    )
  )
  with check (
    exists (
      select 1 from public.organization_members m
      where m.org_id = client_segments.org_id
        and m.user_id = auth.uid()
        and (
          m.role in ('owner', 'admin')
          or coalesce((m.permissions->>'settings')::boolean, false) = true
        )
    )
  );

grant select, insert, update, delete on public.client_segments to authenticated;

notify pgrst, 'reload schema';
