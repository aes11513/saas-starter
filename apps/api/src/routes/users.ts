import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, requireOrg, AuthedRequest } from '../middleware/auth';

export const usersRouter = Router();

usersRouter.get('/me', requireAuth, async (req: AuthedRequest, res) => {
  const u = await prisma.user.findUnique({
    where: { id: req.user!.id },
    select: { id: true, email: true, name: true, globalRole: true, createdAt: true },
  });
  res.json(u);
});

usersRouter.get('/org', requireAuth, requireOrg, async (req: AuthedRequest, res) => {
  // Org-scoped user listing. NOTE the `where: { memberships: { some: { orgId } } }`
  // — this is the tenancy boundary. Forgetting it is the #1 SaaS data-leak bug.
  const users = await prisma.user.findMany({
    where: { memberships: { some: { orgId: req.org!.id } } },
    select: { id: true, email: true, name: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
  res.json(users);
});
