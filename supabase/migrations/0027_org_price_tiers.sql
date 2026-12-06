-- 0027_org_price_tiers.sql
-- Adds configurable price tiers (markup coefficients on cost_price) to organizations

alter table public.organizations
  add column if not exists price_tiers jsonb not null default '[]'::jsonb;

notify pgrst, 'reload schema';
