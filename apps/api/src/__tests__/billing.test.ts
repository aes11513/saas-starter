import { describe, it, expect, vi } from 'vitest';

describe('Stripe webhook idempotency contract', () => {
  it('handleStripeEvent skips a duplicate event id', async () => {
    vi.doMock('../lib/prisma', () => ({
      prisma: {
        processedWebhook: {
          findUnique: vi.fn().mockResolvedValueOnce({ id: 'evt_1' }), // seen
          create: vi.fn(),
        },
      },
    }));
    const { handleStripeEvent } = await import('../services/billing');
    const event = { id: 'evt_1', type: 'customer.subscription.updated', data: { object: {} } } as never;
    await expect(handleStripeEvent(event)).resolves.toBe(false);
  });
});
