import Stripe from 'stripe';
import { env } from '../lib/env';
import { prisma } from '../lib/prisma';
import { logger } from '../lib/logger';
import { audit } from './audit';

/**
 * Stripe integration. Uses TEST MODE keys by default — drop in real `sk_live_…`
 * to ship to prod. The webhook handler is **idempotent** by Stripe event.id, so
 * Stripe's at-least-once delivery semantics are safe.
 */
export const stripe = new Stripe(env.STRIPE_SECRET_KEY, { apiVersion: '2024-06-20' });

/** Create-or-get the Stripe Customer for an org. */
export async function getOrCreateCustomer(orgId: string): Promise<string> {
  const org = await prisma.organization.findUniqueOrThrow({ where: { id: orgId } });
  if (org.stripeCustomerId) return org.stripeCustomerId;
  const customer = await stripe.customers.create({ name: org.name, metadata: { orgId } });
  await prisma.organization.update({ where: { id: orgId }, data: { stripeCustomerId: customer.id } });
  return customer.id;
}

/** Build a Checkout session for the Pro plan. */
export async function createCheckoutSession(orgId: string): Promise<string> {
  const customer = await getOrCreateCustomer(orgId);
  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer,
    line_items: [{ price: env.STRIPE_PRICE_PRO, quantity: 1 }],
    success_url: `${env.WEB_URL}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env.WEB_URL}/billing/cancel`,
    metadata: { orgId },
    subscription_data: { metadata: { orgId } },
  });
  await audit('billing.checkout.created', { orgId, meta: { sessionId: session.id } });
  return session.url!;
}

/**
 * Idempotently process a Stripe webhook event.
 * Returns true if processed, false if already seen.
 */
export async function handleStripeEvent(event: Stripe.Event): Promise<boolean> {
  // Idempotency guard
  const seen = await prisma.processedWebhook.findUnique({ where: { id: event.id } });
  if (seen) {
    logger.info({ eventId: event.id, type: event.type }, 'webhook already processed, skipping');
    return false;
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed':
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
        await syncSubscription(event);
        break;
      case 'customer.subscription.deleted':
        await markCanceled(event);
        break;
      default:
        logger.debug({ type: event.type }, 'unhandled stripe event');
    }
    await prisma.processedWebhook.create({ data: { id: event.id, type: event.type } });
    return true;
  } catch (e) {
    logger.error({ err: e, eventId: event.id }, 'stripe webhook handler failed');
    throw e; // let Stripe retry
  }
}

async function syncSubscription(event: Stripe.Event) {
  const sub = event.data.object as Stripe.Subscription;
  const orgId = (sub.metadata?.orgId as string) ?? null;
  if (!orgId) return;

  await prisma.subscription.upsert({
    where: { orgId },
    create: {
      orgId,
      stripeSubscriptionId: sub.id,
      stripePriceId: sub.items.data[0]!.price.id,
      status: mapStatus(sub.status),
      currentPeriodEnd: new Date(sub.current_period_end * 1000),
      cancelAtPeriodEnd: sub.cancel_at_period_end,
    },
    update: {
      stripePriceId: sub.items.data[0]!.price.id,
      status: mapStatus(sub.status),
      currentPeriodEnd: new Date(sub.current_period_end * 1000),
      cancelAtPeriodEnd: sub.cancel_at_period_end,
    },
  });
  await prisma.organization.update({ where: { id: orgId }, data: { plan: 'PRO' } });
  await audit('billing.subscription.synced', { orgId, meta: { status: sub.status } });
}

async function markCanceled(event: Stripe.Event) {
  const sub = event.data.object as Stripe.Subscription;
  const orgId = (sub.metadata?.orgId as string) ?? null;
  if (!orgId) return;
  await prisma.subscription.update({ where: { orgId }, data: { status: 'CANCELED' } });
  await prisma.organization.update({ where: { id: orgId }, data: { plan: 'FREE' } });
  await audit('billing.subscription.canceled', { orgId });
}

function mapStatus(s: Stripe.Subscription.Status) {
  // Stripe has more states than we model; collapse to our enum.
  switch (s) {
    case 'trialing': return 'TRIALING' as const;
    case 'active':   return 'ACTIVE' as const;
    case 'past_due':
    case 'unpaid':   return 'PAST_DUE' as const;
    case 'canceled':
    case 'incomplete_expired': return 'CANCELED' as const;
    default: return 'INCOMPLETE' as const;
  }
}
