-- 0018_communications_categories_and_access.sql
-- Adds niche/category tracking for analytics and per-campaign manager access control

alter table public.call_campaigns
  add column if not exists category text,
  add column if not exists assigned_user_ids uuid[] not null default '{}';

alter table public.call_leads
  add column if not exists category text;

create index if not exists idx_call_campaigns_category
  on public.call_campaigns (org_id, category);

create index if not exists idx_call_leads_category
  on public.call_leads (org_id, category);

notify pgrst, 'reload schema';
