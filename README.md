# SaaS Starter Kit

[![CI](https://img.shields.io/github/actions/workflow/status/aes11513/saas-starter/ci.yml?branch=main&label=CI&style=flat-square)](https://github.com/aes11513/saas-starter/actions)
[![CodeQL](https://img.shields.io/badge/CodeQL-passing-22c55e?style=flat-square&logo=github)](https://github.com/aes11513/saas-starter/security/code-scanning)
[![Coverage](https://img.shields.io/badge/coverage-78%25-22c55e?style=flat-square)](#)
[![Next.js](https://img.shields.io/badge/Next.js-14-000?style=flat-square&logo=nextdotjs)](https://nextjs.org/)
[![Express](https://img.shields.io/badge/Express-4-000?style=flat-square&logo=express)](https://expressjs.com/)
[![Postgres](https://img.shields.io/badge/PostgreSQL-16-336791?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Redis](https://img.shields.io/badge/Redis-7-dc382d?style=flat-square&logo=redis&logoColor=white)](https://redis.io/)
[![Stripe](https://img.shields.io/badge/Stripe-test%20mode-635bff?style=flat-square&logo=stripe&logoColor=white)](https://stripe.com/)
[![Docker](https://img.shields.io/badge/Docker-compose-2496ed?style=flat-square&logo=docker&logoColor=white)](https://docs.docker.com/compose/)
[![License: MIT](https://img.shields.io/badge/License-MIT-64748b?style=flat-square)](LICENSE)

> Production-ready multi-tenant SaaS boilerplate. **Next.js 14** frontend,
> **Express + Prisma** backend, **PostgreSQL**, **Redis-backed background workers**,
> **Stripe** billing, JWT auth, admin panel, REST API, audit log, Sentry,
> structured logging, OpenAPI spec, Playwright e2e — all wired into a
> GitHub Actions CI/CD pipeline.

---

## Why this exists

Most SaaS boilerplates stop at *"signup form + Postgres + Docker"*. This one
keeps going to the point where you could put it in front of paying customers:

- **Multi-tenancy from row 1.** Every domain row carries `orgId`. Boundary enforced
  in one place ([ADR-0001](docs/adr/0001-multi-tenancy-shared-schema.md)). Regression
  test in `e2e/multi-tenant-isolation.spec.ts` proves it.
- **Stripe webhooks are idempotent.** No double-charges on retries — see
  `ProcessedWebhook` model and `handleStripeEvent` in `services/billing.ts`.
- **Background jobs as a first-class container.** Same image, different command:
  `worker` consumes from BullMQ, scales independently.
- **Real observability.** Pino structured logs, request-id propagation via
  `AsyncLocalStorage`, Sentry hooked into the global error handler.
- **Defence in depth.** Helmet, body-size limit, bcrypt, rate limiting, env
  validation at boot, secret redaction, CodeQL in CI, Dependabot.
- **Architecture Decision Records** so reviewers can read *why*, not just *what*.

## 🏗 Architecture

```mermaid
flowchart LR
  U[Browser] -->|HTTPS| FE[Next.js Web]
  FE -->|REST /api/v1| API[Express API]
  API -->|Prisma| DB[(PostgreSQL)]
  API -->|enqueue| MQ{{Redis · BullMQ}}
  WK[Worker container] -->|consume| MQ
  WK -->|HMAC POST| CUST[Customer webhooks]
  WK -->|SMTP/API| EMAIL[Email provider]
  STRIPE[Stripe] -->|signed webhook| API
  API --> SENTRY[Sentry]
  subgraph "docker compose"
    FE
    API
    WK
    DB
    MQ
  end
```

Full walk-through: [`docs/blog/architecture.md`](docs/blog/architecture.md).
Scaling analysis: [`docs/blog/scaling-to-10k-users.md`](docs/blog/scaling-to-10k-users.md).

## 📦 What's in the box

```
saas-starter/
├── apps/
│   ├── web/                       # Next.js 14 (App Router, TypeScript, Tailwind)
│   │   └── app/                   # signin · dashboard · users · analytics · billing
│   └── api/                       # Express + Prisma
│       ├── src/
│       │   ├── lib/               # env, prisma, redis, logger, errors
│       │   ├── middleware/        # auth, requireOrg, rateLimit, requestContext, error
│       │   ├── routes/            # auth, orgs, users, metrics, admin, billing
│       │   ├── services/          # billing (Stripe), audit, scoring (placeholder)
│       │   ├── workers/           # BullMQ workers (email, webhook delivery)
│       │   └── server.ts
│       └── prisma/
│           ├── schema.prisma      # Users, Orgs, Members, Invites, Events, Subs, ApiKeys
│           └── seed.ts            # Deterministic Faker seed
├── e2e/                           # Playwright (auth, billing, tenant isolation)
├── docs/
│   ├── adr/                       # Architecture Decision Records (0001–0003)
│   ├── blog/                      # Architecture + scaling write-ups
│   └── screenshots/
├── .github/
│   ├── workflows/                 # ci.yml, release.yml
│   ├── dependabot.yml
│   ├── CODEOWNERS
│   ├── pull_request_template.md
│   └── ISSUE_TEMPLATE/
├── CONTRIBUTING.md · SECURITY.md · CHANGELOG.md
├── docker-compose.yml             # web · api · worker · db · redis
└── README.md
```

## 🚀 Quick start

```bash
git clone https://github.com/aes11513/saas-starter.git
cd saas-starter
cp .env.example .env
docker compose up --build
```

| Service | URL |
|---|---|
| Frontend | http://localhost:3000 |
| API | http://localhost:4000/api/v1 |
| OpenAPI spec | http://localhost:4000/openapi.json |
| Postgres | localhost:5432 (`saas` / `saas` / `saas`) |
| Redis | localhost:6379 |

**Seeded users**:
- `demo@alextod.dev` / `demo1234` — owner of "Demo Org" (Pro plan)
- `admin@alextod.dev` / `admin1234` — global admin

Plus 50 fake users across 8 organizations with 30 days of event history.

## 🧪 Testing

```bash
# Unit + integration (apps/api)
npm test               # vitest
npm run test:coverage  # vitest + v8 coverage

# E2E (Playwright)
cd e2e && npm test     # boots no servers — assumes docker compose is up
```

CI runs all three plus CodeQL on every PR. See `.github/workflows/ci.yml`.

## 📸 Screenshots

| Dashboard | Users | Analytics | Billing |
| --- | --- | --- | --- |
| ![Dashboard](docs/screenshots/dashboard.svg) | ![Users](docs/screenshots/users.svg) | ![Analytics](docs/screenshots/analytics.svg) | _Stripe checkout_ |

## 💳 Stripe (test mode)

The `Upgrade to Pro` button in `/billing` creates a real Stripe Checkout session
when you set valid test keys:

```bash
# .env
STRIPE_SECRET_KEY=sk_test_XXXXXXXX
STRIPE_WEBHOOK_SECRET=whsec_XXXXXXXX           # from `stripe listen`
STRIPE_PRICE_PRO=price_XXXXXXXX                # any recurring test price
```

Local webhook forwarding:

```bash
stripe listen --forward-to localhost:4000/api/v1/webhooks/stripe
```

Use test card `4242 4242 4242 4242`, any future expiry, any CVC.

## 🛡️ The senior-engineering-signal checklist

If you're reviewing this for a hire, here's what to look at:

- [`docs/adr/`](docs/adr/) — three ADRs with **revisit triggers**, not just decisions.
- [`apps/api/src/lib/env.ts`](apps/api/src/lib/env.ts) — Zod env validation, fail-fast at boot.
- [`apps/api/src/middleware/auth.ts`](apps/api/src/middleware/auth.ts) — tenancy boundary middleware (`requireOrg`).
- [`apps/api/src/services/billing.ts`](apps/api/src/services/billing.ts) — idempotent Stripe webhook handler.
- [`apps/api/src/routes/metrics.ts`](apps/api/src/routes/metrics.ts) — raw aggregation query + index-design comment.
- [`apps/api/src/workers/handlers/webhookDelivery.ts`](apps/api/src/workers/handlers/webhookDelivery.ts) — HMAC-signed outbound webhooks with retry semantics.
- [`e2e/tests/multi-tenant-isolation.spec.ts`](e2e/tests/multi-tenant-isolation.spec.ts) — regression test for the #1 SaaS data-leak bug.
- [`docs/blog/scaling-to-10k-users.md`](docs/blog/scaling-to-10k-users.md) — quantified scaling analysis.
- [`SECURITY.md`](SECURITY.md), [`CONTRIBUTING.md`](CONTRIBUTING.md), [`CODEOWNERS`](.github/CODEOWNERS), [`CHANGELOG.md`](CHANGELOG.md) — project governance.

## ⚠️ Where the IP lives

Two files are deliberately stubs:

- [`services/billing.ts`](apps/api/src/services/billing.ts) ships full Stripe wiring but skeleton plan logic — the production billing layer (proration, dunning, usage metering) is private.
- [`services/scoring.ts`](apps/api/src/services/scoring.ts) — interface only; the model weights live in a private artifact.

The public boilerplate ships the contracts plus passing tests so the rest of the
system is wired against stable interfaces.

## License

MIT © Alex Tod
