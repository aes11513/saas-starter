import { logger } from '../../lib/logger';

export interface EmailJob { to: string; subject: string; body: string }

/**
 * 🚧 Email transport — placeholder.
 * In production, swap for Postmark / Resend / SES. The job contract stays the
 * same so producers don't change.
 */
export async function sendEmail(job: EmailJob): Promise<void> {
  logger.info({ to: job.to, subject: job.subject }, 'EMAIL (stub) would send');
  // Simulate latency
  await new Promise((r) => setTimeout(r, 50));
}
