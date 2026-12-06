import { redirect } from 'next/navigation';
import { requireOrgAccess } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { getCachedCatalogMeta } from '@/lib/productsCache';
import ProductsClient from './ProductsClient';
import type {
  PrintOptionRecord,
  PrintZoneRecord,
  WarehouseStockRecord,
} from '@/types/crm';

export const dynamic = 'force-dynamic';

export default async function ProductsPage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const { org, isAdmin, permissions } = await requireOrgAccess(orgSlug);

  if (!isAdmin && !permissions.products) {
    redirect(`/w/${org.slug}`);
  }

  const canViewCost = isAdmin || permissions.view_cost_price;
  const admin = createAdminClient();

  const optColumns = canViewCost
    ? 'id, org_id, name, price, cost_price, is_active, position, created_at'
    : 'id, org_id, name, price, is_active, position, created_at';

  const [catalogMeta, optionsRes, stockRes, zonesRes] = await Promise.all([
    getCachedCatalogMeta(org.id),
    admin
      .from('print_options')
      .select(optColumns)
      .eq('org_id', org.id)
      .order('position', { ascending: true }),
    admin
      .from('warehouse_stock')
      .select(
        'id, org_id, warehouse_id, product_id, quantity, reserved_qty, min_quantity, updated_at, warehouse:warehouses(id, name)'
      )
      .eq('org_id', org.id)
      .limit(500),
    admin
      .from('print_zones')
      .select(
        'id, org_id, name, default_width_cm, default_height_cm, position, is_active, created_at'
      )
      .eq('org_id', org.id)
      .order('position', { ascending: true }),
  ]);

  return (
    <ProductsClient
      org={org}
      initialProducts={[]}
      initialTotalCount={catalogMeta.totalCount}
      initialUncategorizedCount={catalogMeta.uncategorizedCount}
      initialCountsByCategory={catalogMeta.countsByCategoryId}
      initialBrandsByCategory={catalogMeta.brandsByCategoryId}
      initialCategories={catalogMeta.categories}
      initialStock={
        (stockRes.data || []) as unknown as WarehouseStockRecord[]
      }
      initialPrintOptions={
        (optionsRes.data || []) as unknown as PrintOptionRecord[]
      }
      initialPrintZones={
        (zonesRes.data || []) as unknown as PrintZoneRecord[]
      }
      printOptionsMigrationMissing={Boolean(optionsRes.error)}
      categoriesMigrationMissing={catalogMeta.categoriesMigrationMissing}
      categoriesError={catalogMeta.categoriesError}
      printZonesMigrationMissing={Boolean(zonesRes.error)}
      canViewCost={canViewCost}
      canManage={isAdmin || permissions.products}
    />
  );
}
