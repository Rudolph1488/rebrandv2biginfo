import type { SupabaseClient } from '@supabase/supabase-js';

const SUPABASE_PAGE_SIZE = 1000;

/**
 * Fetches all rows from any Supabase query builder in 1,000-row pages
 * so results are never silently truncated by PostgREST's 1,000-row cap
 * or arbitrary `.limit()` calls.
 */
export async function fetchAllFromQuery<T = Record<string, unknown>>(
  buildQuery: () => {
    range: (
      from: number,
      to: number
    ) => PromiseLike<{ data: unknown[] | null; error: unknown }>;
  }
): Promise<T[]> {
  const all: T[] = [];
  let from = 0;

  while (true) {
    const { data, error } = await buildQuery().range(
      from,
      from + SUPABASE_PAGE_SIZE - 1
    );
    if (error || !data || data.length === 0) break;

    all.push(...(data as T[]));
    if (data.length < SUPABASE_PAGE_SIZE) break;
    from += SUPABASE_PAGE_SIZE;
  }

  return all;
}

export async function fetchAllOrgProducts<T = Record<string, unknown>>(
  supabase: SupabaseClient,
  params: {
    orgId: string;
    columns: string;
    onlyActive?: boolean;
    orderBy?: { column: string; ascending: boolean };
  }
): Promise<T[]> {
  return fetchAllFromQuery<T>(() => {
    let query = supabase
      .from('products')
      .select(params.columns)
      .eq('org_id', params.orgId);

    if (params.onlyActive) {
      query = query.eq('is_active', true);
    }

    if (params.orderBy) {
      query = query.order(params.orderBy.column, {
        ascending: params.orderBy.ascending,
      });
    }

    return query;
  });
}
