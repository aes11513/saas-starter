import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import { getCtx } from '../middleware/requestContext';

/**
 * Write an audit log entry. Fire-and-forget: a logging failure must never break
 * the user-facing request. We still log the error so we can spot persistent issues.
 */
export async function audit(action: string, opts: { orgId?: string; actorId?: string; target?: string; meta?: object; ip?: string } = {}) {
  const ctx = getCtx();
  try {
    await prisma.auditLog.create({
      data: {
        action,
        orgId: opts.orgId ?? ctx?.orgId,
        actorId: opts.actorId ?? ctx?.userId,
        target: opts.target,
        meta: opts.meta as object,
        ip: opts.ip,
      },
    });
  } catch (e) {
    logger.warn({ err: e, action }, 'audit log write failed');
  }
}
