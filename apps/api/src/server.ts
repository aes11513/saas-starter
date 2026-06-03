import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import * as Sentry from '@sentry/node';
import { env } from './lib/env';
import { logger } from './lib/logger';
import { requestContext } from './middleware/requestContext';
import { errorHandler } from './middleware/error';
import { authRouter } from './routes/auth';
import { orgsRouter } from './routes/orgs';
import { usersRouter } from './routes/users';
import { metricsRouter } from './routes/metrics';
import { adminRouter } from './routes/admin';
import { billingRouter, stripeWebhookHandler } from './routes/billing';
import { openapi } from './openapi';

if (env.SENTRY_DSN) Sentry.init({ dsn: env.SENTRY_DSN, environment: env.NODE_ENV, tracesSampleRate: 0.1 });

const app = express();

app.use(helmet());
app.use(cors({ origin: env.WEB_URL, credentials: true }));
app.use(requestContext);

// ─── Stripe webhook MUST be mounted before the global JSON body parser ──
app.post('/api/v1/webhooks/stripe', ...stripeWebhookHandler);

app.use(express.json({ limit: '256kb' }));

app.get('/health', (_req, res) => res.json({ ok: true, env: env.NODE_ENV }));
app.get('/openapi.json', (_req, res) => res.json(openapi));

app.use('/api/v1/auth',    authRouter);
app.use('/api/v1/users',   usersRouter);
app.use('/api/v1/orgs',    orgsRouter);
app.use('/api/v1/metrics', metricsRouter);
app.use('/api/v1/admin',   adminRouter);
app.use('/api/v1/billing', billingRouter);

app.use(errorHandler);

const server = app.listen(env.PORT, () => logger.info({ port: env.PORT }, 'api listening'));

// Graceful shutdown — give in-flight requests 10s to finish.
const shutdown = (sig: string) => {
  logger.info({ sig }, 'shutdown');
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000).unref();
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));

export { app };
