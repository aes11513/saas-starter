/**
 * Worker process entrypoint. Run as a separate container in production:
 *   node dist/workers/index.js
 * Sharing the same image / codebase but a different command keeps deployment
 * simple while isolating worker CPU/memory from the web tier.
 */
import { Worker } from 'bullmq';
import { redis } from '../lib/redis';
import { logger } from '../lib/logger';
import { sendEmail } from './handlers/email';
import { deliverWebhook } from './handlers/webhookDelivery';

const workers = [
  new Worker('email',            async (job) => sendEmail(job.data),       { connection: redis, concurrency: 5 }),
  new Worker('webhook-delivery', async (job) => deliverWebhook(job.data),  { connection: redis, concurrency: 10 }),
];

workers.forEach((w) => {
  w.on('completed', (job) => logger.info({ jobId: job.id, queue: w.name }, 'job done'));
  w.on('failed',    (job, err) => logger.error({ jobId: job?.id, queue: w.name, err }, 'job failed'));
});

logger.info({ count: workers.length }, 'workers started');

process.on('SIGTERM', async () => {
  logger.info('SIGTERM — graceful shutdown');
  await Promise.all(workers.map((w) => w.close()));
  process.exit(0);
});
