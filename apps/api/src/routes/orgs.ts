import { Router } from 'express';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { ApiError } from '../lib/errors';
import { requireAuth, requireOrg, requireOrgRole, AuthedRequest } from '../middleware/auth';
import { audit } from '../services/audit';
import { queues } from '../workers/queue';
import { env } from '../lib/env';

export const orgsRouter = Router();

orgsRouter.use(requireAuth);

/** List my orgs */
orgsRouter.get('/', async (req: AuthedRequest, res) => {
  const orgs = await prisma.organization.findMany({
    where: { members: { some: { userId: req.user!.id } } },
    include: { _count: { select: { members: true, events: true } } },
  });
  res.json(orgs);
});

/** List members of the current org */
orgsRouter.get('/:orgId/members', requireOrg, async (req: AuthedRequest, res) => {
  const members = await prisma.orgMember.findMany({
    where: { orgId: req.org!.id },
    include: { user: { select: { id: true, email: true, name: true } } },
    orderBy: { createdAt: 'asc' },
  });
  res.json(members);
});

const inviteSchema = z.object({ email: z.string().email(), role: z.enum(['ADMIN', 'MEMBER']) });

orgsRouter.post('/:orgId/invites', requireOrg, requireOrgRole('OWNER', 'ADMIN'), async (req: AuthedRequest, res, next) => {
  try {
    const { email, role } = inviteSchema.parse(req.body);
    const existingMember = await prisma.user.findFirst({
      where: { email, memberships: { some: { orgId: req.org!.id } } },
    });
    if (existingMember) throw ApiError.conflict('ALREADY_MEMBER', 'User is already in this org');

    const invite = await prisma.invite.create({
      data: {
        orgId: req.org!.id,
        email,
        role,
        token: randomBytes(24).toString('base64url'),
        invitedById: req.user!.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
      },
    });
    await audit('org.invite.sent', { orgId: req.org!.id, target: email, meta: { role } });
    await queues.email.add('invite', {
      to: email,
      subject: `You're invited`,
      body: `Accept your invite: ${env.WEB_URL}/invites/${invite.token}`,
    });
    res.status(201).json({ id: invite.id, expiresAt: invite.expiresAt });
  } catch (e) { next(e); }
});

orgsRouter.post('/invites/:token/accept', async (req: AuthedRequest, res, next) => {
  try {
    const invite = await prisma.invite.findUnique({ where: { token: req.params.token } });
    if (!invite || invite.status !== 'PENDING' || invite.expiresAt < new Date()) {
      throw ApiError.badRequest('INVALID_INVITE', 'Invite is invalid or expired');
    }
    if (invite.email.toLowerCase() !== req.user!.email.toLowerCase()) {
      throw ApiError.forbidden('WRONG_USER', 'Invite was sent to a different email');
    }

    // Single transaction: create the membership + mark the invite as accepted.
    await prisma.$transaction([
      prisma.orgMember.create({
        data: { userId: req.user!.id, orgId: invite.orgId, role: invite.role },
      }),
      prisma.invite.update({ where: { id: invite.id }, data: { status: 'ACCEPTED' } }),
    ]);
    await audit('org.invite.accepted', { orgId: invite.orgId, actorId: req.user!.id });
    res.json({ ok: true, orgId: invite.orgId });
  } catch (e) { next(e); }
});

orgsRouter.delete('/:orgId/members/:userId', requireOrg, requireOrgRole('OWNER', 'ADMIN'), async (req: AuthedRequest, res, next) => {
  try {
    const target = await prisma.orgMember.findUnique({
      where: { userId_orgId: { userId: req.params.userId, orgId: req.org!.id } },
    });
    if (!target) throw ApiError.notFound();
    if (target.role === 'OWNER') throw ApiError.forbidden('CANT_REMOVE_OWNER');
    await prisma.orgMember.delete({ where: { id: target.id } });
    await audit('org.member.removed', { orgId: req.org!.id, target: req.params.userId });
    res.json({ ok: true });
  } catch (e) { next(e); }
});
