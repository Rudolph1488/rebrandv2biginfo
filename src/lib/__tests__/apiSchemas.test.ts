import { describe, expect, it } from 'vitest';
import {
  inviteAcceptSchema,
  orderStatusSchema,
  parseJsonBody,
  placesSearchSchema,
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
});
