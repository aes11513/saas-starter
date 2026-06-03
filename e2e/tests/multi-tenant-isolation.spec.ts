import { test, expect, request } from '@playwright/test';

/**
 * Tenancy boundary regression test.
 *
 * 1. Sign in as the demo user (member of demo-org).
 * 2. Try to read metrics for a *different* org id.
 * 3. API MUST return 403 NOT_A_MEMBER — never 200.
 *
 * This is the test you wish you had when the dreaded "Customer A sees
 * Customer B's data" incident report lands in your inbox.
 */
test('Cannot read metrics for an org you do not belong to', async () => {
  const ctx = await request.newContext({ baseURL: process.env.API_URL ?? 'http://localhost:4000' });
  const signin = await ctx.post('/api/v1/auth/demo');
  const { token } = await signin.json();
  expect(token).toBeTruthy();

  const r = await ctx.get('/api/v1/metrics/summary', {
    headers: { Authorization: `Bearer ${token}`, 'X-Org-Id': 'org_does_not_exist_or_other_tenant' },
  });
  expect(r.status()).toBe(403);
  const body = await r.json();
  expect(body.error.code).toBe('NOT_A_MEMBER');
});
