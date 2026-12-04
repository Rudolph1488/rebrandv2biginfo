import { describe, expect, it } from 'vitest';
import {
  communicationsLeadsSchema,
  createOrderSchema,
  inviteAcceptSchema,
  novaposhtaActionSchema,
  onboardingSchema,
  orderDeleteSchema,
  orderDetailPatchSchema,
  orderStatusSchema,
  packingCompleteSchema,
  parseJsonBody,
  placesSearchSchema,
  productionStatusSchema,
  productsMutationSchema,
  pushSubscribeSchema,
  pushTestSchema,
  settingsStatusesSchema,
  superadminCreateOrgSchema,
  taskMutationSchema,
  warehouseMovementSchema,
  warehouseSupplySchema,
} from '../validation/apiSchemas';

const VALID_UUID = '11111111-1111-4111-8111-111111111111';

describe('apiSchemas', () => {
  it('validates orderStatusSchema', () => {
    expect(
      orderStatusSchema.safeParse({
        orgId: VALID_UUID,
        orderId: VALID_UUID,
        newStatusId: VALID_UUID,
        deadline: '2026-12-31',
      }).success
    ).toBe(true);

    expect(
      orderStatusSchema.safeParse({
        orgId: 'bad-id',
        orderId: VALID_UUID,
        newStatusId: VALID_UUID,
      }).success
    ).toBe(false);

    expect(
      orderStatusSchema.safeParse({
        orgId: VALID_UUID,
        orderId: VALID_UUID,
        newStatusId: VALID_UUID,
        deadline: '31.12.2026',
      }).success
    ).toBe(false);
  });

  it('validates placesSearchSchema', () => {
    expect(
      placesSearchSchema.safeParse({
        orgId: VALID_UUID,
        campaignId: VALID_UUID,
        query: 'ресторани',
        city: 'Калуш',
      }).success
    ).toBe(true);

    expect(
      placesSearchSchema.safeParse({
        orgId: VALID_UUID,
        campaignId: VALID_UUID,
        query: '   ',
      }).success
    ).toBe(false);
  });

  it('validates inviteAcceptSchema and parseJsonBody errors', async () => {
    expect(
      inviteAcceptSchema.safeParse({
        token: 'abc-123',
        password: 'secret',
      }).success
    ).toBe(true);

    const badJsonReq = new Request('https://example.com', {
      method: 'POST',
      body: '{invalid',
    });
    const res = await parseJsonBody(badJsonReq, inviteAcceptSchema);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.response.status).toBe(400);
    }
  });

  it('validates warehouse, production and packing schemas', () => {
    expect(
      warehouseSupplySchema.safeParse({
        orgId: VALID_UUID,
        warehouseId: VALID_UUID,
        supplierName: 'Постачальник',
        items: [{ productId: VALID_UUID, quantity: 5, unitCost: 120 }],
      }).success
    ).toBe(true);

    expect(
      warehouseSupplySchema.safeParse({
        orgId: VALID_UUID,
        warehouseId: VALID_UUID,
        supplierName: 'Постачальник',
        items: [],
      }).success
    ).toBe(false);

    expect(
      warehouseMovementSchema.safeParse({
        orgId: VALID_UUID,
        type: 'transfer',
        warehouseId: VALID_UUID,
        targetWarehouseId: VALID_UUID,
        productId: VALID_UUID,
        quantity: 2,
      }).success
    ).toBe(true);

    expect(
      productionStatusSchema.safeParse({
        orgId: VALID_UUID,
        orderId: VALID_UUID,
        action: 'pause',
      }).success
    ).toBe(true);

    expect(
      packingCompleteSchema.safeParse({
        orgId: VALID_UUID,
        orderId: VALID_UUID,
        action: 'ship',
      }).success
    ).toBe(true);
  });

  it('validates createOrder, communicationsLeads, settingsStatuses and novaposhta schemas', () => {
    expect(
      createOrderSchema.safeParse({
        orgId: VALID_UUID,
        totalAmount: 1000,
        totalCost: 400,
        items: [{ name: 'Футболка', qty: 2, unit_price: 500, unit_cost: 200 }],
      }).success
    ).toBe(true);

    expect(
      communicationsLeadsSchema.safeParse({
        action: 'distribute',
        orgId: VALID_UUID,
        campaignId: VALID_UUID,
        memberUserIds: [VALID_UUID],
      }).success
    ).toBe(true);

    expect(
      settingsStatusesSchema.safeParse({
        orgId: VALID_UUID,
        statuses: [{ name: 'Нове', color: '#6366f1', is_final: false }],
      }).success
    ).toBe(true);

    expect(
      novaposhtaActionSchema.safeParse({
        orgId: VALID_UUID,
        action: 'cities',
        cityName: 'Київ',
      }).success
    ).toBe(true);
  });

  it('validates onboarding, superadmin and push schemas', () => {
    expect(
      onboardingSchema.safeParse({
        orgId: VALID_UUID,
        name: 'Моя компанія',
        primaryColor: '#6366f1',
        currency: 'UAH',
        statuses: [{ name: 'Нове', color: '#3b82f6' }],
      }).success
    ).toBe(true);

    expect(
      superadminCreateOrgSchema.safeParse({
        name: 'Test Org',
        slug: 'test-org',
        ownerEmail: 'bad-email',
      }).success
    ).toBe(false);

    expect(
      pushSubscribeSchema.safeParse({
        orgId: VALID_UUID,
        permission: 'granted',
      }).success
    ).toBe(true);

    expect(
      pushTestSchema.safeParse({
        orgId: VALID_UUID,
        orgSlug: 'my-org',
      }).success
    ).toBe(true);
  });

  it('validates orderDetailPatchSchema and orderDeleteSchema', () => {
    expect(
      orderDetailPatchSchema.safeParse({
        action: 'update_deadline',
        orgId: VALID_UUID,
        deadline: '2026-12-20',
      }).success
    ).toBe(true);

    expect(
      orderDetailPatchSchema.safeParse({
        action: 'record_payment',
        orgId: VALID_UUID,
        amount: 500,
      }).success
    ).toBe(true);

    expect(
      orderDetailPatchSchema.safeParse({
        action: 'record_payment',
        orgId: VALID_UUID,
        amount: 0,
      }).success
    ).toBe(false);

    expect(
      orderDeleteSchema.safeParse({ orgId: VALID_UUID }).success
    ).toBe(true);
  });

  it('validates productsMutationSchema and taskMutationSchema', () => {
    expect(
      productsMutationSchema.safeParse({
        action: 'save_product',
        orgId: VALID_UUID,
        name: 'Худі оверсайз',
        salePrice: 1200,
        unit: 'шт',
      }).success
    ).toBe(true);

    expect(
      productsMutationSchema.safeParse({
        action: 'save_category',
        orgId: VALID_UUID,
        name: 'Одяг',
        brandingMode: 'apparel',
      }).success
    ).toBe(true);

    expect(
      productsMutationSchema.safeParse({
        action: 'save_dtf_settings',
        orgId: VALID_UUID,
        dtfSettings: {
          roll_width_cm: 58,
          margin_cm: 1,
          price_per_linear_m: 450,
          cost_per_linear_m: 220,
          press_fee_per_print: 25,
        },
      }).success
    ).toBe(true);

    expect(
      taskMutationSchema.safeParse({
        orgId: VALID_UUID,
        kind: 'client',
        id: VALID_UUID,
        action: 'complete',
      }).success
    ).toBe(true);

    expect(
      taskMutationSchema.safeParse({
        orgId: VALID_UUID,
        kind: 'lead',
        id: VALID_UUID,
        action: 'snooze',
        nextIso: '2026-12-20T10:00:00.000Z',
      }).success
    ).toBe(true);
  });
});
