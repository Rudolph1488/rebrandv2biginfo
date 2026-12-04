import { NextResponse } from 'next/server';
import { getUserContext } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { normalizePhoneDigits } from '@/lib/phone';
import { checkRateLimit, getClientIp } from '@/lib/rateLimit';
import { logEvent } from '@/lib/logger';
import { parseJsonBody, placesSearchSchema } from '@/lib/validation/apiSchemas';

interface GooglePlaceItem {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  rating?: number;
  userRatingCount?: number;
}

export async function POST(request: Request) {
  const ctx = await getUserContext();
  if (!ctx) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const rl = checkRateLimit(
      `places-search:${ctx.user.id}:${getClientIp(request)}`,
      { limit: 20, windowMs: 60_000 }
    );
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Забагато запитів. Спробуйте за хвилину.' },
        {
          status: 429,
          headers: { 'Retry-After': String(rl.retryAfterSeconds) },
        }
      );
    }

    const parsed = await parseJsonBody(request, placesSearchSchema);
    if (!parsed.ok) return parsed.response;
    const { orgId, campaignId, query, city, category } = parsed.data;

    const membership = ctx.memberships.find((m) => m.org_id === orgId);
    const hasAccess =
      ctx.profile?.is_super_admin ||
      membership?.role === 'owner' ||
      membership?.role === 'admin' ||
      Boolean(membership?.permissions?.communications);

    if (!hasAccess) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (!campaignId || !query?.trim()) {
      return NextResponse.json(
        { error: 'Вкажіть кампанію та пошуковий запит (напр. стоматологія)' },
        { status: 400 }
      );
    }

    const apiKey = process.env.GOOGLE_PLACES_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            'Не налаштовано GOOGLE_PLACES_API_KEY у змінних середовища. Додайте ключ Google Places API (New) у .env.local або Vercel, або скористайтесь імпортом CSV/Excel.',
          code: 'MISSING_API_KEY',
        },
        { status: 400 }
      );
    }

    const textQuery = city?.trim()
      ? `${query.trim()}, ${city.trim()}`
      : query.trim();

    const collected: GooglePlaceItem[] = [];
    let pageToken: string | undefined;

    for (let page = 0; page < 2; page++) {
      const res = await fetch(
        'https://places.googleapis.com/v1/places:searchText',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': apiKey,
            'X-Goog-FieldMask':
              'places.id,places.displayName,places.formattedAddress,places.nationalPhoneNumber,places.internationalPhoneNumber,places.websiteUri,places.rating,places.userRatingCount,nextPageToken',
          },
          body: JSON.stringify({
            textQuery,
            languageCode: 'uk',
            pageSize: 20,
            ...(pageToken ? { pageToken } : {}),
          }),
        }
      );

      if (!res.ok) {
        const errBody = await res.text();
        return NextResponse.json(
          { error: `Помилка Google Places API: ${errBody}` },
          { status: 502 }
        );
      }

      const data = (await res.json()) as {
        places?: GooglePlaceItem[];
        nextPageToken?: string;
      };
      if (data.places?.length) {
        collected.push(...data.places);
      }
      if (!data.nextPageToken) break;
      pageToken = data.nextPageToken;
    }

    const admin = createAdminClient();
    const [{ data: existing }, { data: campaignRow }] = await Promise.all([
      admin
        .from('call_leads')
        .select('google_place_id, phone_normalized')
        .eq('org_id', orgId),
      admin
        .from('call_campaigns')
        .select('id, category')
        .eq('id', campaignId)
        .eq('org_id', orgId)
        .maybeSingle(),
    ]);

    const effectiveCategory =
      category?.trim() || campaignRow?.category || query.trim();

    if (campaignRow && !campaignRow.category && effectiveCategory) {
      await admin
        .from('call_campaigns')
        .update({ category: effectiveCategory })
        .eq('id', campaignId)
        .eq('org_id', orgId);
    }

    const seenPlaceIds = new Set(
      (existing || [])
        .map((e) => e.google_place_id)
        .filter((v): v is string => Boolean(v))
    );
    const seenPhones = new Set(
      (existing || [])
        .map((e) => e.phone_normalized)
        .filter((v): v is string => Boolean(v))
    );

    const toInsert: Array<Record<string, unknown>> = [];
    let skippedDuplicates = 0;

    for (const p of collected) {
      const placeId = p.id || null;
      const phone =
        p.internationalPhoneNumber || p.nationalPhoneNumber || null;
      const phoneNorm = normalizePhoneDigits(phone);

      if (
        (placeId && seenPlaceIds.has(placeId)) ||
        (phoneNorm && seenPhones.has(phoneNorm))
      ) {
        skippedDuplicates++;
        continue;
      }

      if (placeId) seenPlaceIds.add(placeId);
      if (phoneNorm) seenPhones.add(phoneNorm);

      toInsert.push({
        org_id: orgId,
        campaign_id: campaignId,
        category: effectiveCategory || null,
        company_name: p.displayName?.text || 'Без назви',
        phone,
        phone_normalized: phoneNorm,
        address: p.formattedAddress || null,
        city: city?.trim() || null,
        website: p.websiteUri || null,
        google_place_id: placeId,
        rating: p.rating ?? null,
        reviews_count: p.userRatingCount ?? null,
        status: 'new',
      });
    }

    let inserted: unknown[] = [];
    if (toInsert.length > 0) {
      const { data: rows, error: insertErr } = await admin
        .from('call_leads')
        .insert(toInsert)
        .select('*');

      if (insertErr) {
        return NextResponse.json(
          { error: insertErr.message },
          { status: 500 }
        );
      }
      inserted = rows || [];
    }

    return NextResponse.json({
      ok: true,
      foundCount: collected.length,
      insertedCount: inserted.length,
      skippedDuplicates,
      leads: inserted,
    });
  } catch (err) {
    logEvent('error', 'Google Places search failed', {
      route: '/api/communications/places-search',
      userId: ctx.user.id,
      error: err instanceof Error ? err.message : String(err),
    });
    return NextResponse.json(
      { error: 'Не вдалося виконати пошук у Google Maps' },
      { status: 500 }
    );
  }
}
