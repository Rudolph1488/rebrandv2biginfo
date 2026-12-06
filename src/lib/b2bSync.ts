import type { createAdminClient } from '@/lib/supabase/admin';
import { logEvent } from '@/lib/logger';

type AdminClient = ReturnType<typeof createAdminClient>;

function mapStageToB2BStatus(stage?: {
  slug?: string | null;
  name?: string | null;
  is_final?: boolean | null;
  position?: number | null;
}): string {
  if (!stage) return 'processing';
  const slug = (stage.slug || '').toLowerCase();
  const name = (stage.name || '').toLowerCase();

  if (
    slug.includes('cancel') ||
    name.includes('скас') ||
    name.includes('відмін')
  ) {
    return 'cancelled';
  }
  if (stage.is_final || slug.includes('done') || slug.includes('complet') || name.includes('викон') || name.includes('заверш')) {
    return 'completed';
  }
  if (slug.includes('ship') || slug.includes('sent') || name.includes('відправ') || name.includes('достав')) {
    return 'shipped';
  }
  if (stage.position === 0 || slug === 'new' || name === 'нове') {
    return 'new';
  }
  return 'processing';
}

export async function syncOrderToB2B(
  admin: AdminClient,
  params: {
    orgId: string;
    orderId: string;
    newStatusId?: string | null;
    ttn?: string | null;
  }
): Promise<void> {
  try {
    const { data: order } = await admin
      .from('orders')
      .select('id, external_id, channel_id, status_id, ttn')
      .eq('id', params.orderId)
      .eq('org_id', params.orgId)
      .maybeSingle();

    if (!order || !order.external_id || !order.channel_id) return;

    const { data: channel } = await admin
      .from('integration_channels')
      .select('id, type, is_active, config, webhook_secret')
      .eq('id', order.channel_id)
      .eq('org_id', params.orgId)
      .maybeSingle();

    if (!channel || !channel.is_active || channel.type !== 'b2b') return;

    const cfg = (channel.config || {}) as Record<string, unknown>;
    const rawUrl =
      (typeof cfg.b2b_url === 'string' && cfg.b2b_url.trim()) ||
      process.env.B2B_PORTAL_URL ||
      '';
    if (!rawUrl) return;

    const baseUrl = rawUrl.replace(/\/+$/, '');
    const webhookEndpoint = baseUrl.endsWith('/api/webhook/crm')
      ? baseUrl
      : `${baseUrl}/api/webhook/crm`;

    const apiKey =
      (typeof cfg.b2b_api_key === 'string' && cfg.b2b_api_key.trim()) ||
      channel.webhook_secret ||
      process.env.B2B_API_KEY ||
      '';

    const effectiveStatusId = params.newStatusId ?? order.status_id;
    let b2bStatus = 'processing';
    if (effectiveStatusId) {
      const { data: stage } = await admin
        .from('order_statuses')
        .select('slug, name, is_final, position')
        .eq('id', effectiveStatusId)
        .maybeSingle();
      if (stage) {
        b2bStatus = mapStageToB2BStatus(stage);
      }
    }

    const effectiveTtn =
      params.ttn !== undefined ? params.ttn || '' : order.ttn || '';

    const payload = {
      externalId: order.external_id,
      orderId: String(order.external_id).replace(/^ORD-/, ''),
      status: b2bStatus,
      ttn: effectiveTtn,
    };

    const res = await fetch(webhookEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      logEvent('warn', 'B2B status sync returned non-OK response', {
        orderId: order.id,
        externalId: order.external_id,
        status: res.status,
      });
    }
  } catch (err) {
    logEvent('warn', 'B2B status sync failed', {
      orderId: params.orderId,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}
