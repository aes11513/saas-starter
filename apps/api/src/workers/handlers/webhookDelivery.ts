import { createHmac } from 'node:crypto';
import { logger } from '../../lib/logger';

export interface WebhookJob {
  url: string;
  payload: unknown;
  secret: string;
  attempt?: number;
}

/**
 * Reliable webhook delivery to customer endpoints.
 *
 * - HMAC-SHA256 signature in X-Signature so receivers can verify.
 * - 5s timeout — we never block a worker on a slow customer.
 * - BullMQ handles exponential backoff (configured on the queue producer).
 * - Failures bubble up so BullMQ retries; permanent failures end in DLQ.
 */
export async function deliverWebhook(job: WebhookJob): Promise<void> {
  const body = JSON.stringify(job.payload);
  const signature = createHmac('sha256', job.secret).update(body).digest('hex');

  const ctl = new AbortController();
  const timeout = setTimeout(() => ctl.abort(), 5000);
  try {
    const r = await fetch(job.url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-signature': signature },
      body,
      signal: ctl.signal,
    });
    if (r.status >= 500) throw new Error(`upstream ${r.status}`);
    if (r.status >= 400) {
      // 4xx is a client error — don't retry forever
      logger.warn({ url: job.url, status: r.status }, 'webhook rejected (no retry)');
      return;
    }
    logger.info({ url: job.url, status: r.status }, 'webhook delivered');
  } finally {
    clearTimeout(timeout);
  }
}
