import { Router } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma';
import { env } from '../lib/env';
import { ApiError } from '../lib/errors';
import { audit } from '../services/audit';
import { rateLimit } from '../middleware/rateLimit';
import { queues } from '../workers/queue';

export const authRouter = Router();

const credSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  name: z.string().min(1).max(80).optional(),
});

const limitWrite = rateLimit({ windowSec: 60, max: 10, keyPrefix: 'auth' });

authRouter.post('/signup', limitWrite, async (req, res, next) => {
  try {
    const { email, password, name } = credSchema.parse(req.body);
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) throw ApiError.conflict('EMAIL_TAKEN', 'Email already registered');

    const user = await prisma.user.create({
      data: { email, name, passwordHash: await bcrypt.hash(password, 10) },
    });

    // Every new user gets a personal organization. Org-less users are a footgun.
    const org = await prisma.organization.create({
      data: {
        slug: `${email.split('@')[0]}-${user.id.slice(-4)}`.toLowerCase(),
        name: name ? `${name}'s workspace` : 'My workspace',
        members: { create: { userId: user.id, role: 'OWNER' } },
      },
    });

    await audit('user.signup', { actorId: user.id, orgId: org.id, ip: req.ip });
    await queues.email.add('welcome', {
      to: user.email,
      subject: 'Welcome to SaaS Starter',
      body: 'Thanks for signing up.',
    });

    res.status(201).json({ id: user.id, email: user.email, orgId: org.id });
  } catch (e) { next(e); }
});

authRouter.post('/signin', limitWrite, async (req, res, next) => {
  try {
    const { email, password } = credSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      // Same error for both cases — don't reveal whether the email exists.
      throw ApiError.unauthorized('BAD_CREDENTIALS', 'Invalid email or password');
    }
    const memberships = await prisma.orgMember.findMany({
      where: { userId: user.id },
      select: { orgId: true, role: true, org: { select: { name: true, slug: true } } },
    });
    const token = jwt.sign({ sub: user.id }, env.JWT_SECRET, { expiresIn: '7d' });
    await audit('user.signin', { actorId: user.id, ip: req.ip });
    res.json({ token, user: { id: user.id, email: user.email, name: user.name }, memberships });
  } catch (e) { next(e); }
});

authRouter.post('/demo', async (_req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { email: 'demo@alextod.dev' } });
    if (!user) throw ApiError.notFound('DEMO_NOT_SEEDED', 'Run prisma seed first');
    const memberships = await prisma.orgMember.findMany({
      where: { userId: user.id },
      select: { orgId: true, role: true, org: { select: { name: true, slug: true } } },
    });
    const token = jwt.sign({ sub: user.id }, env.JWT_SECRET, { expiresIn: '24h' });
    res.json({ token, user: { id: user.id, email: user.email }, memberships });
  } catch (e) { next(e); }
});
