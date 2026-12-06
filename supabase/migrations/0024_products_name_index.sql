-- 0024_products_name_index.sql
-- Speeds up paginated alphabetical product listing and search per organization

create index if not exists idx_products_org_name
  on public.products (org_id, name);

notify pgrst, 'reload schema';
