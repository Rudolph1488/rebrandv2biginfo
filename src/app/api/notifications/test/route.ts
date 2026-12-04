import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { sendOrgPushNotification } from '@/lib/push';
import { logEvent } from '@/lib/logger';
import { parseJsonBody, pushTestSchema } from '@/lib/validation/apiSchemas';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const parsed = await parseJsonBody(request, pushTestSchema);
    if (!parsed.ok) return parsed.response;
    const { orgId, orgSlug } = parsed.data;

    const result = await sendOrgPushNotification({
      orgId,
      targetUserId: user.id,
      eventType: 'test',
      title: '🔔 Тестове сповіщення CENTRUM',
      body: 'Push-сповіщення працюють як швейцарський годинник!',
      url: orgSlug ? `/w/${orgSlug}` : '/',
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    logEvent('error', 'Test push failed', {
      route: '/api/notifications/test',
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500 }
    );
  }
}
