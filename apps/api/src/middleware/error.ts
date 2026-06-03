import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import * as Sentry from '@sentry/node';
import { ApiError } from '../lib/errors';
import { logger } from '../lib/logger';
import { getCtx } from './requestContext';

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  const ctx = getCtx();

  if (err instanceof ApiError) {
    return res.status(err.status).json({
      error: { code: err.code, message: err.message, details: err.details, requestId: ctx?.requestId },
    });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid input',
        details: err.flatten().fieldErrors,
        requestId: ctx?.requestId,
      },
    });
  }

  // Unknown — log and report. Never leak the message to the client.
  logger.error({ err, requestId: ctx?.requestId }, 'unhandled error');
  Sentry.captureException(err);
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Internal server error', requestId: ctx?.requestId } });
}
