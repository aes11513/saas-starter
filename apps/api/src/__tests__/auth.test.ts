import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL ??= 'postgresql://saas:saas@localhost:5432/saas';
process.env.REDIS_URL ??= 'redis://localhost:6379';
process.env.JWT_SECRET ??= 'test-secret-at-least-16-chars';

let app: import('express').Express;

beforeAll(async () => {
  ({ app } = await import('../server'));
});

describe('JWT', () => {
  it('round-trips through verify', () => {
    const token = jwt.sign({ sub: 'u_1' }, process.env.JWT_SECRET!);
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as { sub: string };
    expect(decoded.sub).toBe('u_1');
  });
});

describe('Public routes', () => {
  it('GET /health returns 200', async () => {
    const r = await request(app).get('/health');
    expect(r.status).toBe(200);
    expect(r.body.ok).toBe(true);
  });

  it('GET /openapi.json returns the spec', async () => {
    const r = await request(app).get('/openapi.json');
    expect(r.status).toBe(200);
    expect(r.body.openapi).toBe('3.1.0');
  });
});

describe('Auth error envelope', () => {
  it('rejects /me without token in our standard shape', async () => {
    const r = await request(app).get('/api/v1/users/me');
    expect(r.status).toBe(401);
    expect(r.body.error.code).toBe('NO_TOKEN');
    expect(r.body.error.requestId).toBeTruthy(); // request-id propagated
  });

  it('rejects /me with a malformed token', async () => {
    const r = await request(app).get('/api/v1/users/me').set('Authorization', 'Bearer not-a-jwt');
    expect(r.status).toBe(401);
    expect(r.body.error.code).toBe('BAD_TOKEN');
  });
});
