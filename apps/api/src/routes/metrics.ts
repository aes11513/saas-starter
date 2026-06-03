import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { requireAuth, requireOrg, AuthedRequest } from '../middleware/auth';

export const metricsRouter = Router();

metricsRouter.use(requireAuth, requireOrg);

const querySchema = z.object({ days: z.coerce.number().int().min(1).max(90).default(14) });

metricsRouter.get('/summary', async (req: AuthedRequest, res, next) => {
  try {
    const { days } = querySchema.parse(req.query);
    const since = new Date(Date.now() - days * 86400_000);

    /**
     * N+1 vs aggregation:
     *
     * The naive way is `findMany` then bucket in JS. Fine for the demo, but
     * for an org with 10M events it ships 10M rows over the wire.
     *
     * Below we use raw aggregation. The composite index
     * `@@index([orgId, type, createdAt])` makes it an index-only scan.
     */
    const rows = await prisma.$queryRaw<Array<{ day: Date; type: string; count: bigint }>>`
      SELECT date_trunc('day', "createdAt") AS day, "type", COUNT(*)::bigint AS count
      FROM "Event"
      WHERE "orgId" = ${req.org!.id} AND "createdAt" >= ${since}
      GROUP BY day, type
      ORDER BY day ASC
    `;

    const byDay: Record<string, Record<string, number>> = {};
    let total = 0;
    const typeTotals: Record<string, number> = {};
    for (const r of rows) {
      const key = r.day.toISOString().slice(0, 10);
      byDay[key] ??= {};
      const n = Number(r.count);
      byDay[key][r.type] = n;
      total += n;
      typeTotals[r.type] = (typeTotals[r.type] ?? 0) + n;
    }

    res.json({
      range: { days },
      total,
      byDay,
      topTypes: Object.entries(typeTotals).sort((a, b) => b[1] - a[1]).slice(0, 5),
    });
  } catch (e) { next(e); }
});
