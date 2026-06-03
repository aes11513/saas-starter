/**
 * Hand-curated minimal OpenAPI 3.1 spec.
 *
 * For a richer setup we'd generate from Zod via @asteasolutions/zod-to-openapi;
 * this small static doc keeps the public boilerplate dependency-light while
 * still letting clients consume /openapi.json or render Swagger UI.
 */
export const openapi = {
  openapi: '3.1.0',
  info: { title: 'SaaS Starter API', version: '1.0.0' },
  servers: [{ url: '/api/v1' }],
  components: {
    securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: { code: { type: 'string' }, message: { type: 'string' }, requestId: { type: 'string' } },
          },
        },
      },
    },
  },
  paths: {
    '/auth/signup':  { post: { summary: 'Create account', responses: { '201': { description: 'Created' } } } },
    '/auth/signin':  { post: { summary: 'Sign in', responses: { '200': { description: 'OK' } } } },
    '/auth/demo':    { post: { summary: 'Sign in as demo user', responses: { '200': { description: 'OK' } } } },
    '/orgs':         { get: { summary: 'List my orgs', security: [{ bearer: [] }], responses: { '200': { description: 'OK' } } } },
    '/orgs/{orgId}/members': { get: { summary: 'List members', security: [{ bearer: [] }], responses: { '200': { description: 'OK' } } } },
    '/orgs/{orgId}/invites': { post: { summary: 'Invite user', security: [{ bearer: [] }], responses: { '201': { description: 'Created' } } } },
    '/metrics/summary': { get: { summary: 'Aggregated event metrics', security: [{ bearer: [] }], responses: { '200': { description: 'OK' } } } },
    '/billing/checkout': { post: { summary: 'Create Stripe checkout session', security: [{ bearer: [] }], responses: { '200': { description: 'Checkout URL' } } } },
    '/webhooks/stripe':  { post: { summary: 'Stripe webhook receiver', responses: { '200': { description: 'OK' } } } },
  },
} as const;
