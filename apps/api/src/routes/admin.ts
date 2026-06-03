import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, requireGlobalAdmin, AuthedRequest } from '../middleware/auth';
import { audit } from '../services/audit';

export const adminRouter = Router();
adminRouter.use(requireAuth, requireGlobalAdmin);

adminRouter.get('/stats', async (_req, res) => {
  const [users, orgs, events, subs] = await Promise.all([
    prisma.user.count(),
    prisma.organization.count(),
    prisma.event.count(),
    prisma.subscription.count({ where: { status: 'ACTIVE' } }),
  ]);
  res.json({ users, orgs, events, activeSubscriptions: subs });
});

adminRouter.get('/audit', async (req, res) => {
  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: { actor: { select: { email: true } }, org: { select: { name: true } } },
  });
  res.json(logs);
});

adminRouter.delete('/users/:id', async (req: AuthedRequest, res) => {
  await prisma.user.delete({ where: { id: req.params.id } });
  await audit('admin.user.deleted', { target: req.params.id });
  res.json({ ok: true });
});
