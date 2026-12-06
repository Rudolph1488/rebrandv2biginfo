import { unstable_cache, revalidateTag } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { fetchAllFromQuery } from '@/lib/fetchAllOrgProducts';
import type { ProductCategoryRecord } from '@/types/crm';

export interface BrandFolderSummary {
  brand: string;
  count: number;
}

export interface CachedCatalogMeta {
  categories: ProductCategoryRecord[];
  categoriesMigrationMissing: boolean;
  categoriesError: string | null;
  totalCount: number;
  uncategorizedCount: number;
  countsByCategoryId: Record<string, number>;
  brandsByCategoryId: Record<string, BrandFolderSummary[]>;
}

export function productsCacheTag(orgId: string): string {
  return `products-${orgId}`;
}

export function invalidateProductsCache(orgId: string): void {
  try {
    revalidateTag(productsCacheTag(orgId), { expire: 0 });
  } catch {
    // Ignore outside Next.js request lifecycle (e.g. unit tests)
  }
}

export async function getCachedCatalogMeta(
  orgId: string
): Promise<CachedCatalogMeta> {
  const cachedFn = unstable_cache(
    async (): Promise<CachedCatalogMeta> => {
      const admin = createAdminClient();

      const { error: brandColErr } = await admin
        .from('products')
        .select('brand')
        .limit(1);
      const hasBrandCol = !brandColErr;

      const [categoriesRes, productRows] = await Promise.all([
        admin
          .from('product_categories')
          .select('id, org_id, name, branding_mode, position, created_at')
          .eq('org_id', orgId)
          .order('position', { ascending: true })
          .order('name', { ascending: true }),
        fetchAllFromQuery<{ category_id: string | null; brand?: string | null }>(() =>
          admin
            .from('products')
            .select(hasBrandCol ? 'category_id, brand' : 'category_id')
            .eq('org_id', orgId)
            .eq('is_active', true)
        ),
      ]);

      const countsByCategoryId: Record<string, number> = {};
      const brandMapByCat = new Map<string, Map<string, number>>();
      let uncategorizedCount = 0;

      for (const row of productRows) {
        if (row.category_id) {
          countsByCategoryId[row.category_id] =
            (countsByCategoryId[row.category_id] || 0) + 1;

          const cleanBrand = row.brand ? String(row.brand).trim() : '';
          if (cleanBrand) {
            let bMap = brandMapByCat.get(row.category_id);
            if (!bMap) {
              bMap = new Map<string, number>();
              brandMapByCat.set(row.category_id, bMap);
            }
            bMap.set(cleanBrand, (bMap.get(cleanBrand) || 0) + 1);
          }
        } else {
          uncategorizedCount++;
        }
      }

      const brandsByCategoryId: Record<string, BrandFolderSummary[]> = {};
      for (const [catId, bMap] of brandMapByCat.entries()) {
        brandsByCategoryId[catId] = Array.from(bMap.entries())
          .map(([brand, count]) => ({ brand, count }))
          .sort((a, b) => b.count - a.count || a.brand.localeCompare(b.brand, 'uk'));
      }

      return {
        categories: (categoriesRes.data || []) as ProductCategoryRecord[],
        categoriesMigrationMissing: Boolean(categoriesRes.error),
        categoriesError: categoriesRes.error?.message || null,
        totalCount: productRows.length,
        uncategorizedCount,
        countsByCategoryId,
        brandsByCategoryId,
      };
    },
    ['catalog-meta-v2', orgId],
    {
      revalidate: 300,
      tags: [productsCacheTag(orgId)],
    }
  );

  return cachedFn();
}
