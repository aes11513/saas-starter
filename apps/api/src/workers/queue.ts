import { Queue, QueueEvents } from 'bullmq';
import { redis } from '../lib/redis';

/**
 * Queue registry. Adding a new background job = add a new Queue here +
 * a Worker in workers/index.ts. Producer/consumer share the same name string.
 */
export const queues = {
  email:           new Queue('email',           { connection: redis }),
  webhookDelivery: new Queue('webhook-delivery', { connection: redis }),
} as const;

export type QueueName = keyof typeof queues;

// Wire up basic observability — every queue gets failure logging.
for (const [name, q] of Object.entries(queues)) {
  const events = new QueueEvents(q.name, { connection: redis });
  events.on('failed', ({ jobId, failedReason }) => {
    // In prod this would also fire a Sentry breadcrumb / alert
    // eslint-disable-next-line no-console
    console.warn(`[queue:${name}] job ${jobId} failed: ${failedReason}`);
  });
}
