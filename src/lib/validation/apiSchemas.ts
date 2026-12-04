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

export const warehouseSupplySchema = z.object({
  orgId: uuidStr,
  warehouseId: uuidStr,
  supplierName: z.string().trim().min(1, 'Вкажіть постачальника').max(200),
  invoiceNumber: z.string().trim().max(100).optional(),
  comment: z.string().trim().max(1000).optional(),
  recordCashflow: z.boolean().optional(),
  items: z
    .array(
      z.object({
        productId: uuidStr,
        quantity: z.coerce.number().positive('Кількість має бути > 0'),
        unitCost: z.coerce.number().min(0).default(0),
      })
    )
    .min(1, 'Додайте хоча б 1 товар'),
});

export const warehouseMovementSchema = z.object({
  orgId: uuidStr,
  type: z.enum(['receipt', 'write_off', 'transfer', 'adjustment']),
  warehouseId: uuidStr,
  targetWarehouseId: uuidStr.optional().nullable().or(z.literal('')),
  productId: uuidStr,
  quantity: z.coerce.number().positive('Кількість має бути > 0'),
  unitCost: z.coerce.number().min(0).optional(),
  comment: z.string().trim().max(1000).optional(),
});

export const productionStatusSchema = z.object({
  orgId: uuidStr,
  orderId: uuidStr,
  productionStatus: z.enum(['pending', 'in_progress', 'done']).optional(),
  action: z.enum(['start', 'pause', 'resume', 'done', 'reopen']).optional(),
});

export const packingCompleteSchema = z.object({
  orgId: uuidStr,
  orderId: uuidStr,
  action: z.enum(['pack', 'ship']).default('pack'),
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
