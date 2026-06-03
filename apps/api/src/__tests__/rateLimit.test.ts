import { describe, it, expect, vi } from 'vitest';

describe('rateLimit middleware', () => {
  it('blocks the (max+1)th request', async () => {
    const calls: number[] = [];
    vi.doMock('../lib/redis', () => ({
      redis: {
        incr:   vi.fn(async () => { calls.push(1); return calls.length; }),
        expire: vi.fn(),
      },
    }));
    const { rateLimit } = await import('../middleware/rateLimit');
    const mw = rateLimit({ windowSec: 60, max: 2, keyPrefix: 'test' });
    const next = vi.fn();
    const req = { ip: '1.2.3.4' } as never;
    await mw(req, {} as never, next);
    await mw(req, {} as never, next);
    await mw(req, {} as never, next); // 3rd → should fail
    const lastCall = next.mock.calls.at(-1)?.[0];
    expect(lastCall?.code).toBe('RATE_LIMITED');
  });
});
