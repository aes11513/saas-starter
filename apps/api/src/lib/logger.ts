import pino from 'pino';

// Structured JSON logs in prod, pretty in dev. Every log line gets request-id
// + user-id + org-id from the request scope (see middleware/requestContext.ts).
export const logger = pino({
  level: process.env.LOG_LEVEL ?? 'info',
  redact: ['req.headers.authorization', 'req.headers.cookie', '*.password', '*.passwordHash'],
  transport:
    process.env.NODE_ENV === 'production'
      ? undefined
      : { target: 'pino-pretty', options: { colorize: true, translateTime: 'HH:MM:ss' } },
});
