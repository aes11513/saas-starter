import { randomUUID } from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';
import type { Request, Response, NextFunction } from 'express';
import { logger } from '../lib/logger';

interface Ctx { requestId: string; userId?: string; orgId?: string }

// One ALS instance per process. Lets any code, deep in the call stack,
// reach the current request without prop-drilling.
const als = new AsyncLocalStorage<Ctx>();

export function getCtx(): Ctx | undefined { return als.getStore(); }
export function setCtxUser(userId: string, orgId?: string) {
  const store = als.getStore();
  if (store) { store.userId = userId; if (orgId) store.orgId = orgId; }
}

export function requestContext(req: Request, res: Response, next: NextFunction) {
  const requestId = (req.headers['x-request-id'] as string) || randomUUID();
  res.setHeader('x-request-id', requestId);
  als.run({ requestId }, () => {
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      const ms = Number(process.hrtime.bigint() - start) / 1e6;
      logger.info(
        { requestId, method: req.method, path: req.path, status: res.statusCode, ms: ms.toFixed(1) },
        'request',
      );
    });
    next();
  });
}
