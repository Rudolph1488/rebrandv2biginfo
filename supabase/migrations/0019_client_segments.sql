-- 0019_client_segments.sql
-- Adds audience/group segment column to clients for targeting, reports, and call campaign imports

alter table public.clients
  add column if not exists segment text;

create index if not exists idx_clients_org_segment
  on public.clients (org_id, segment);

notify pgrst, 'reload schema';
