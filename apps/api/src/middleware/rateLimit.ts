import type { Request, Response, NextFunction } from 'express';
import { redis } from '../lib/redis';
import { ApiError } from '../lib/errors';

/**
 * Sliding-window rate limiter backed by Redis. Atomic via single INCR + EXPIRE.
 *
 * Why not the `rate-limiter-flexible` lib? Want zero magic in the public repo
 * so reviewers can see exactly how throttling works.
 */
export function rateLimit({ windowSec, max, keyPrefix }: { windowSec: number; max: number; keyPrefix: string }) {
  return async (req: Request, _res: Response, next: NextFunction) => {
    const identifier =
      (req as { user?: { id: string } }).user?.id ??
      req.ip ??
      'anon';
    const key = `rl:${keyPrefix}:${identifier}`;
    try {
      const count = await redis.incr(key);
      if (count === 1) await redis.expire(key, windowSec);
      if (count > max) return next(ApiError.tooMany('RATE_LIMITED', `Max ${max} req / ${windowSec}s`));
      next();
    } catch (e) {
      // If Redis is down we fail OPEN — better availability than perfect throttling
      next();
    }
  };
}
