-- 0026_products_brand.sql
-- Adds brand column to products for brand sub-folders inside categories

alter table public.products
  add column if not exists brand text;

create index if not exists idx_products_org_cat_brand
  on public.products (org_id, category_id, brand, name);

notify pgrst, 'reload schema';
