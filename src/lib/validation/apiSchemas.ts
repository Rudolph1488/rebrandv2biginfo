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

const incomingBrandingSchema = z.object({
  method: z.enum(['dtf', 'embroidery', 'sublimation']),
  print_zone_id: uuidStr.nullable().optional().default(null),
  print_option_id: uuidStr.nullable().optional().default(null),
  zone_name: z.string().trim().min(1).max(120),
  width_cm: z.coerce.number().min(0).nullable().optional(),
  height_cm: z.coerce.number().min(0).nullable().optional(),
  roll_meters: z.coerce.number().min(0).nullable().optional(),
  film_cost_total: z.coerce.number().min(0).optional(),
  press_cost_total: z.coerce.number().min(0).optional(),
  unit_cost: z.coerce.number().min(0),
  unit_price: z.coerce.number().min(0),
});

export const createOrderSchema = z.object({
  orgId: uuidStr,
  statusId: uuidStr.nullable().optional().default(null),
  clientId: uuidStr.nullable().optional().default(null),
  warehouseId: uuidStr.nullable().optional().default(null),
  sourceName: z.string().trim().max(120).optional(),
  totalAmount: z.coerce.number().min(0),
  totalCost: z.coerce.number().min(0),
  ttn: z.string().trim().max(100).nullable().optional(),
  deliveryCity: z.string().trim().max(200).nullable().optional(),
  deliveryWarehouse: z.string().trim().max(300).nullable().optional(),
  notes: z.string().trim().max(4000).nullable().optional(),
  items: z
    .array(
      z.object({
        product_id: uuidStr.nullable().optional().default(null),
        name: z.string().trim().min(1, 'Вкажіть назву позиції').max(300),
        qty: z.coerce.number().positive('Кількість має бути > 0'),
        unit_price: z.coerce.number().min(0),
        unit_cost: z.coerce.number().min(0),
        attributes: z.record(z.string(), z.string()).optional().default({}),
        branding_method: z
          .enum(['none', 'dtf', 'embroidery', 'sublimation'])
          .optional()
          .default('none'),
        mockup_url: z.string().trim().max(2000).nullable().optional().default(null),
        brandings: z.array(incomingBrandingSchema).optional().default([]),
      })
    )
    .min(1, 'Додайте хоча б одну позицію'),
});

export const communicationsLeadsSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('import'),
    orgId: uuidStr,
    campaignId: uuidStr,
    category: z.string().trim().max(120).optional(),
    rows: z
      .array(
        z.object({
          company_name: z.string().trim().min(1).max(300),
          contact_person: z.string().trim().max(200).optional(),
          phone: z.string().trim().max(60).optional(),
          address: z.string().trim().max(400).optional(),
          city: z.string().trim().max(120).optional(),
          website: z.string().trim().max(500).optional(),
          notes: z.string().trim().max(2000).optional(),
        })
      )
      .min(1, 'Немає рядків для імпорту'),
  }),
  z.object({
    action: z.literal('import_from_clients'),
    orgId: uuidStr,
    campaignId: uuidStr,
    segment: z.string().trim().max(120).nullable().optional(),
    clientIds: z.array(uuidStr).optional(),
  }),
  z.object({
    action: z.literal('distribute'),
    orgId: uuidStr,
    campaignId: uuidStr,
    memberUserIds: z.array(uuidStr).min(1, 'Оберіть хоча б одного менеджера'),
    limitPerManager: z.coerce.number().int().positive().nullable().optional(),
  }),
  z.object({
    action: z.literal('update_outcome'),
    orgId: uuidStr,
    leadId: uuidStr,
    status: z.enum([
      'new',
      'no_answer',
      'callback',
      'interested',
      'rejected',
      'converted',
    ]),
    notes: z.string().max(4000).nullable().optional(),
    rejection_reason: z.string().max(300).nullable().optional(),
    next_call_at: z.string().max(100).nullable().optional(),
    contact_person: z.string().max(200).nullable().optional(),
  }),
]);

export const settingsStatusesSchema = z.object({
  orgId: uuidStr,
  statuses: z
    .array(
      z.object({
        id: uuidStr.optional(),
        name: z.string().trim().min(1, 'Назва етапу обовʼязкова').max(120),
        color: z.string().trim().max(32),
        is_final: z.boolean(),
      })
    )
    .min(1, 'Потрібен хоча б 1 етап'),
  removedIds: z.array(uuidStr).optional(),
});

export const novaposhtaActionSchema = z.object({
  orgId: uuidStr,
  action: z.enum(['cities', 'warehouses', 'create_ttn']),
  cityName: z.string().trim().max(120).optional(),
  cityRef: z.string().trim().max(120).optional(),
  searchString: z.string().trim().max(120).optional(),
  orderId: uuidStr.optional(),
  recipientCityRef: z.string().trim().max(120).optional(),
  recipientWarehouseRef: z.string().trim().max(120).optional(),
  recipientPhone: z.string().trim().max(60).optional(),
  recipientName: z.string().trim().max(200).optional(),
  weight: z.string().trim().max(32).optional(),
  cost: z.string().trim().max(32).optional(),
  description: z.string().trim().max(300).optional(),
});

export const onboardingSchema = z.object({
  orgId: uuidStr,
  name: z.string().trim().min(1, 'Вкажіть назву компанії').max(200),
  logoUrl: z.string().trim().max(2000).nullable().optional(),
  primaryColor: z.string().trim().min(1).max(32),
  currency: z.string().trim().min(1).max(16),
  statuses: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        color: z.string().trim().max(32),
        is_final: z.boolean().optional(),
      })
    )
    .min(1, 'Потрібен хоча б 1 етап'),
  novaPoshtaKey: z.string().trim().max(256).optional(),
  telegramToken: z.string().trim().max(256).optional(),
  websiteChannelName: z.string().trim().max(120).optional(),
  invites: z
    .array(
      z.object({
        email: z.string().trim().email('Некоректний email'),
        role: z.enum(['admin', 'manager', 'viewer']),
      })
    )
    .optional(),
});

export const superadminCreateOrgSchema = z.object({
  name: z.string().trim().min(1, 'Назва обовʼязкова').max(200),
  slug: z.string().trim().min(1, 'Slug обовʼязковий').max(120),
  ownerEmail: z.string().trim().email('Некоректний email').optional().or(z.literal('')),
  joinAsOwner: z.boolean().optional(),
});

export const pushSubscribeSchema = z.object({
  orgId: uuidStr,
  permission: z
    .enum(['default', 'granted', 'denied', 'unsupported'])
    .optional(),
  subscription: z
    .object({
      endpoint: z.string().url().max(2000),
      keys: z
        .object({
          p256dh: z.string().max(512).optional(),
          auth: z.string().max(512).optional(),
        })
        .optional(),
    })
    .optional()
    .nullable(),
});

export const pushTestSchema = z.object({
  orgId: uuidStr,
  orgSlug: z.string().trim().max(120).optional(),
});

const orderDetailItemInputSchema = z.object({
  product_id: uuidStr.nullable().optional().default(null),
  name: z.string().trim().min(1, 'Вкажіть назву позиції').max(300),
  qty: z.coerce.number().positive('Кількість має бути > 0'),
  unit_price: z.coerce.number().min(0),
  unit_cost: z.coerce.number().min(0),
  attributes: z.record(z.string(), z.string()).optional().default({}),
  brandings: z.array(incomingBrandingSchema).optional().default([]),
});

export const orderDetailPatchSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('save_order'),
    orgId: uuidStr,
    warehouseId: uuidStr.nullable().optional().default(null),
    ttn: z.string().trim().max(100).nullable().optional().default(null),
    deliveryCity: z.string().trim().max(200).nullable().optional().default(null),
    deliveryWarehouse: z
      .string()
      .trim()
      .max(300)
      .nullable()
      .optional()
      .default(null),
    notes: z.string().trim().max(4000).nullable().optional().default(null),
    deadline: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Некоректний формат дати (YYYY-MM-DD)')
      .nullable()
      .optional()
      .or(z.literal('')),
    totalAmount: z.coerce.number().min(0),
    totalCost: z.coerce.number().min(0),
    items: z.array(orderDetailItemInputSchema),
  }),
  z.object({
    action: z.literal('update_deadline'),
    orgId: uuidStr,
    deadline: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Некоректний формат дати (YYYY-MM-DD)')
      .nullable()
      .optional()
      .or(z.literal('')),
  }),
  z.object({
    action: z.literal('update_item_mockups'),
    orgId: uuidStr,
    itemId: uuidStr,
    attributes: z.record(z.string(), z.string()),
  }),
  z.object({
    action: z.literal('record_payment'),
    orgId: uuidStr,
    amount: z.coerce.number().positive('Сума оплати має бути > 0'),
  }),
]);

export const orderDeleteSchema = z.object({
  orgId: uuidStr,
});

const brandingModeSchema = z.enum(['apparel', 'sublimation', 'none']);

export const productsMutationSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('save_product'),
    orgId: uuidStr,
    id: uuidStr.optional(),
    name: z.string().trim().min(1, 'Вкажіть назву товару').max(200),
    sku: z.string().trim().max(100).nullable().optional(),
    category: z.string().trim().max(120).nullable().optional(),
    categoryId: uuidStr.nullable().optional(),
    categoriesMigrationMissing: z.boolean().optional(),
    salePrice: z.coerce.number().min(0, 'Ціна не може бути відʼємною'),
    costPrice: z.coerce.number().min(0).optional(),
    unit: z.string().trim().min(1).max(30).default('шт'),
  }),
  z.object({
    action: z.literal('delete_product'),
    orgId: uuidStr,
    id: uuidStr,
  }),
  z.object({
    action: z.literal('save_category'),
    orgId: uuidStr,
    id: uuidStr.optional(),
    name: z.string().trim().min(1, 'Вкажіть назву категорії').max(120),
    brandingMode: brandingModeSchema,
    position: z.coerce.number().int().min(0).optional(),
  }),
  z.object({
    action: z.literal('seed_categories'),
    orgId: uuidStr,
    categories: z
      .array(
        z.object({
          name: z.string().trim().min(1).max(120),
          branding_mode: brandingModeSchema,
          position: z.coerce.number().int().min(0),
        })
      )
      .min(1)
      .max(50),
  }),
  z.object({
    action: z.literal('delete_category'),
    orgId: uuidStr,
    id: uuidStr,
  }),
  z.object({
    action: z.literal('create_print_zone'),
    orgId: uuidStr,
    name: z.string().trim().min(1, 'Вкажіть назву зони').max(120),
    defaultWidthCm: z.coerce.number().min(1).max(500),
    defaultHeightCm: z.coerce.number().min(1).max(500),
    position: z.coerce.number().int().min(0),
  }),
  z.object({
    action: z.literal('seed_print_zones'),
    orgId: uuidStr,
    zones: z
      .array(
        z.object({
          name: z.string().trim().min(1).max(120),
          default_width_cm: z.coerce.number().min(1).max(500),
          default_height_cm: z.coerce.number().min(1).max(500),
          position: z.coerce.number().int().min(0),
        })
      )
      .min(1)
      .max(50),
  }),
  z.object({
    action: z.literal('delete_print_zone'),
    orgId: uuidStr,
    id: uuidStr,
  }),
  z.object({
    action: z.literal('create_print_option'),
    orgId: uuidStr,
    name: z.string().trim().min(1, 'Вкажіть назву опції').max(120),
    price: z.coerce.number().min(0),
    costPrice: z.coerce.number().min(0).optional(),
    position: z.coerce.number().int().min(0),
  }),
  z.object({
    action: z.literal('seed_print_options'),
    orgId: uuidStr,
    options: z
      .array(
        z.object({
          name: z.string().trim().min(1).max(120),
          price: z.coerce.number().min(0),
          cost_price: z.coerce.number().min(0),
          position: z.coerce.number().int().min(0),
        })
      )
      .min(1)
      .max(50),
  }),
  z.object({
    action: z.literal('delete_print_option'),
    orgId: uuidStr,
    id: uuidStr,
  }),
  z.object({
    action: z.literal('save_dtf_settings'),
    orgId: uuidStr,
    dtfSettings: z.object({
      roll_width_cm: z.coerce.number().min(1).max(500),
      margin_cm: z.coerce.number().min(0).max(50),
      price_per_linear_m: z.coerce.number().min(0),
      cost_per_linear_m: z.coerce.number().min(0),
      press_fee_per_print: z.coerce.number().min(0),
    }),
  }),
]);

export const taskMutationSchema = z.object({
  orgId: uuidStr,
  kind: z.enum(['client', 'lead']),
  id: uuidStr,
  action: z.enum(['complete', 'snooze']),
  nextIso: z.string().datetime().optional(),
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
