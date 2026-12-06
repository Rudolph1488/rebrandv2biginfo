-- 0025_products_trgm_indexes.sql
-- Trigram GIN indexes for instant ILIKE '%...%' search and category folder filtering

create index if not exists idx_products_org_category_name
  on public.products (org_id, category_id, name);

create index if not exists idx_products_name_trgm
  on public.products using gin (name gin_trgm_ops);

create index if not exists idx_products_sku_trgm
  on public.products using gin (sku gin_trgm_ops);

notify pgrst, 'reload schema';
