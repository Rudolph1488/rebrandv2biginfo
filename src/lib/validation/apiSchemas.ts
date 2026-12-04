import { NextResponse } from 'next/server';
import { z } from 'zod';

const uuidStr = z.string().uuid('Некоректний ідентифікатор');

export const orderStatusSchema = z.object({
  orgId: uuidStr,
  orderId: uuidStr,
  newStatusId: uuidStr,
  deadline: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Некоректний формат дати (YYYY-MM-DD)')
    .optional()
    .nullable()
    .or(z.literal('')),
});

export const placesSearchSchema = z.object({
  orgId: uuidStr,
  campaignId: uuidStr,
  query: z
    .string()
    .trim()
    .min(1, 'Вкажіть пошуковий запит')
    .max(120, 'Запит занадто довгий'),
  city: z.string().trim().max(120).optional(),
  category: z.string().trim().max(120).optional(),
});

export const inviteAcceptSchema = z.object({
  token: z.string().trim().min(1, 'Токен відсутній').max(256),
  fullName: z.string().trim().max(120).optional(),
  password: z.string().max(128).optional(),
});

export async function parseJsonBody<T>(
  request: Request,
  schema: z.ZodType<T>
): Promise<
  { ok: true; data: T } | { ok: false; response: NextResponse }
> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Некоректний JSON у тілі запиту' },
        { status: 400 }
      ),
    };
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: firstIssue?.message || 'Некоректні дані запиту',
          issues: parsed.error.issues.map((i) => ({
            path: i.path.join('.'),
            message: i.message,
          })),
        },
        { status: 400 }
      ),
    };
  }

  return { ok: true, data: parsed.data };
}
