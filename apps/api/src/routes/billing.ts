import { Router, raw } from 'express';
import type Stripe from 'stripe';
import { stripe, createCheckoutSession, handleStripeEvent } from '../services/billing';
import { env } from '../lib/env';
import { requireAuth, requireOrg, requireOrgRole, AuthedRequest } from '../middleware/auth';
import { ApiError } from '../lib/errors';
import { logger } from '../lib/logger';

export const billingRouter = Router();

billingRouter.post('/checkout', requireAuth, requireOrg, requireOrgRole('OWNER'), async (req: AuthedRequest, res, next) => {
  try {
    const url = await createCheckoutSession(req.org!.id);
    res.json({ url });
  } catch (e) { next(e); }
});

/**
 * Stripe webhook receiver.
 *
 * IMPORTANT: must read the RAW body to verify the signature — JSON middleware
 * mounted globally would re-stringify and the signature would never match.
 * We mount `raw()` here, locally, instead.
 */
export const stripeWebhookHandler = [
  raw({ type: 'application/json' }),
  async (req: AuthedRequest, res: import('express').Response) => {
    const sig = req.headers['stripe-signature'] as string | undefined;
    if (!sig) return res.status(400).send('missing signature');
    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(req.body, sig, env.STRIPE_WEBHOOK_SECRET);
    } catch (e) {
      logger.warn({ err: e }, 'stripe webhook signature verification failed');
      return res.status(400).send('bad signature');
    }
    try {
      await handleStripeEvent(event);
      res.json({ received: true });
    } catch {
      // 500 -> Stripe will retry. The handler itself is idempotent.
      res.status(500).send('processing failed');
    }
  },
];
