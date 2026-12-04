import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetUserContext = vi.fn();
const mockCreateAdminClient = vi.fn();
const mockRecordAuditLog = vi.fn();

vi.mock('@/lib/auth', () => ({
  getUserContext: () => mockGetUserContext(),
}));

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => mockCreateAdminClient(),
}));

vi.mock('@/lib/audit', () => ({
  recordAuditLog: (...args: unknown[]) => mockRecordAuditLog(...args),
}));

vi.mock('@/lib/logger', () => ({
  logEvent: vi.fn(),
}));

import { POST as productsPost } from '../products/route';
import { PATCH as tasksPatch } from '../tasks/route';
import { PATCH as orderDetailPatch } from '../orders/[orderId]/route';

const ORG_ID = '11111111-1111-4111-8111-111111111111';
const ITEM_ID = '22222222-2222-4222-8222-222222222222';

function makeAdminMock() {
  const chain: Record<string, unknown> = {};
  chain.from = vi.fn(() => chain);
  chain.select = vi.fn(() => chain);
  chain.insert = vi.fn(() => chain);
  chain.update = vi.fn(() => chain);
  chain.delete = vi.fn(() => chain);
  chain.eq = vi.fn(() => chain);
  chain.single = vi.fn(async () => ({
    data: { id: ITEM_ID, org_id: ORG_ID, name: 'Test' },
    error: null,
  }));
  chain.maybeSingle = vi.fn(async () => ({
    data: { id: ITEM_ID, org_id: ORG_ID, order_number: 101 },
    error: null,
  }));
  return chain;
}

describe('API route auth, permissions, and validation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRecordAuditLog.mockResolvedValue(undefined);
    mockCreateAdminClient.mockReturnValue(makeAdminMock());
  });

  it('returns 401 when unauthenticated on /api/products and /api/tasks', async () => {
    mockGetUserContext.mockResolvedValue(null);

    const req1 = new Request('http://localhost/api/products', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    const res1 = await productsPost(req1);
    expect(res1.status).toBe(401);

    const req2 = new Request('http://localhost/api/tasks', {
      method: 'PATCH',
      body: JSON.stringify({}),
    });
    const res2 = await tasksPatch(req2);
    expect(res2.status).toBe(401);
  });

  it('returns 403 when user lacks products permission', async () => {
    mockGetUserContext.mockResolvedValue({
      user: { id: 'u1', email: 'u1@example.com' },
      profile: { is_super_admin: false },
      memberships: [
        {
          org_id: ORG_ID,
          role: 'manager',
          permissions: { products: false },
        },
      ],
    });

    const req = new Request('http://localhost/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'delete_product',
        orgId: ORG_ID,
        id: ITEM_ID,
      }),
    });
    const res = await productsPost(req);
    expect(res.status).toBe(403);
  });

  it('returns 201 and records audit log on /api/products save_product', async () => {
    mockGetUserContext.mockResolvedValue({
      user: { id: 'u1', email: 'u1@example.com' },
      profile: { is_super_admin: false },
      memberships: [
        {
          org_id: ORG_ID,
          role: 'owner',
          permissions: {},
        },
      ],
    });

    const req = new Request('http://localhost/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'save_product',
        orgId: ORG_ID,
        name: 'Футболка',
        salePrice: 550,
        unit: 'шт',
      }),
    });
    const res = await productsPost(req);
    expect(res.status).toBe(201);
    expect(mockRecordAuditLog).toHaveBeenCalledTimes(1);
  });

  it('returns 400 when snooze task is missing nextIso', async () => {
    mockGetUserContext.mockResolvedValue({
      user: { id: 'u1', email: 'u1@example.com' },
      profile: { is_super_admin: false },
      memberships: [
        {
          org_id: ORG_ID,
          role: 'admin',
          permissions: {},
        },
      ],
    });

    const req = new Request('http://localhost/api/tasks', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orgId: ORG_ID,
        kind: 'client',
        id: ITEM_ID,
        action: 'snooze',
      }),
    });
    const res = await tasksPatch(req);
    expect(res.status).toBe(400);
  });

  it('returns 403 when updating order deadline without orders permission', async () => {
    mockGetUserContext.mockResolvedValue({
      user: { id: 'u1', email: 'u1@example.com' },
      profile: { is_super_admin: false },
      memberships: [
        {
          org_id: ORG_ID,
          role: 'manager',
          permissions: { orders: false },
        },
      ],
    });

    const req = new Request(`http://localhost/api/orders/${ITEM_ID}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_deadline',
        orgId: ORG_ID,
        deadline: '2026-12-20',
      }),
    });
    const res = await orderDetailPatch(req, {
      params: Promise.resolve({ orderId: ITEM_ID }),
    });
    expect(res.status).toBe(403);
  });
});
