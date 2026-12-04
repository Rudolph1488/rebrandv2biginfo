import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  const startedAt = Date.now();
  try {
    const admin = createAdminClient();
    const { error } = await admin
      .from('organizations')
      .select('id')
      .limit(1);

    if (error) {
      return NextResponse.json(
        { ok: false, db: 'error', message: error.message },
        { status: 503 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        db: 'ok',
        latencyMs: Date.now() - startedAt,
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { ok: false, db: 'unreachable' },
      { status: 503 }
    );
  }
}
