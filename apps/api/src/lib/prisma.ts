import { PrismaClient } from '@prisma/client';

// Singleton — survives hot reload in dev, no exhausted Postgres connections.
declare global { var __prisma: PrismaClient | undefined; }
export const prisma = global.__prisma ?? new PrismaClient({ log: ['warn', 'error'] });
if (process.env.NODE_ENV !== 'production') global.__prisma = prisma;
