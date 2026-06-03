import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma';
import { env } from '../lib/env';
import { ApiError } from '../lib/errors';
import { setCtxUser } from './requestContext';

export interface AuthedRequest extends Request {
  user?: { id: string; email: string; globalRole: 'USER' | 'ADMIN' };
  // The org the request is scoped to (X-Org-Id header). Membership is verified.
  org?: { id: string; role: 'OWNER' | 'ADMIN' | 'MEMBER' };
}

export async function requireAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw ApiError.unauthorized('NO_TOKEN');

    let payload: { sub: string };
    try { payload = jwt.verify(header.slice(7), env.JWT_SECRET) as { sub: string }; }
    catch { throw ApiError.unauthorized('BAD_TOKEN'); }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, globalRole: true },
    });
    if (!user) throw ApiError.unauthorized('USER_DELETED');
    req.user = user;
    setCtxUser(user.id);
    next();
  } catch (e) { next(e); }
}

/** Resolve org from X-Org-Id header and verify membership. Sets req.org. */
export async function requireOrg(req: AuthedRequest, _res: Response, next: NextFunction) {
  try {
    if (!req.user) throw ApiError.unauthorized();
    const orgId = req.headers['x-org-id'] as string | undefined;
    if (!orgId) throw ApiError.badRequest('NO_ORG', 'X-Org-Id header is required');

    const member = await prisma.orgMember.findUnique({
      where: { userId_orgId: { userId: req.user.id, orgId } },
      select: { role: true },
    });
    if (!member) throw ApiError.forbidden('NOT_A_MEMBER', 'You are not a member of this organization');

    req.org = { id: orgId, role: member.role };
    setCtxUser(req.user.id, orgId);
    next();
  } catch (e) { next(e); }
}

export function requireOrgRole(...allowed: ('OWNER' | 'ADMIN' | 'MEMBER')[]) {
  return (req: AuthedRequest, _res: Response, next: NextFunction) => {
    if (!req.org || !allowed.includes(req.org.role)) return next(ApiError.forbidden());
    next();
  };
}

export function requireGlobalAdmin(req: AuthedRequest, _res: Response, next: NextFunction) {
  if (req.user?.globalRole !== 'ADMIN') return next(ApiError.forbidden());
  next();
}
