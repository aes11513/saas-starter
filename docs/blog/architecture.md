# Anatomy of the SaaS Starter Kit (v1)

> A walkthrough of every moving part. Designed to read like the first week of
> onboarding for a new engineer joining the team.

---

## 30-second tour

```mermaid
flowchart LR
  U[Browser] -->|HTTPS| FE[Next.js Web]
  FE -->|REST /api/v1| API[Express API]
  API -->|Prisma| DB[(Postgres)]
  API -->|enqueue| MQ{{Redis · BullMQ}}
  WK[Worker container] -->|consume| MQ
  WK -->|HMAC POST| CUST[Customer webhooks]
  WK -->|SMTP/API| EMAIL[Email provider]
  STRIPE[Stripe] -->|webhook| API
  API -->|errors+traces| SENTRY[Sentry]
  API -->|structured logs| LOGS[(Log sink)]
```

Three containers:

1. **`api`** — Express, talks to Postgres and Redis. Handles user requests and
   Stripe webhooks.
2. **`worker`** — same image, different command (`node dist/workers/index.js`).
   Drains BullMQ queues. Scales independently from the web tier.
3. **`web`** — Next.js. Static at the edge whenever possible.

Plus two infrastructure services: `db` (Postgres) and `redis`.

## Tenancy model

A user belongs to **zero or many** organizations through `OrgMember`. Every
tenant-scoped resource (`Event`, `ApiKey`, `Invite`, …) carries `orgId`.

```mermaid
erDiagram
  User ||--o{ OrgMember : has
  Organization ||--o{ OrgMember : has
  Organization ||--o{ Event : owns
  Organization ||--o{ Invite : has
  Organization ||--|| Subscription : has
```

The tenancy boundary is enforced in **one place**: the `requireOrg` middleware.
It reads `X-Org-Id`, verifies membership, and sets `req.org`. Every tenant-scoped
route asks for `req.org.id`. There is no `orgId` query parameter accepted from
the user — full stop.

→ Full reasoning in [ADR-0001](../adr/0001-multi-tenancy-shared-schema.md).

## The auth flow

1. `POST /auth/signup` — bcrypt-hash, insert user, **create personal org**, queue welcome email.
2. `POST /auth/signin` — verify password, return JWT + memberships array.
3. `POST /auth/demo` — sign in as `demo@alextod.dev` (always seeded, idempotent).

The signin response includes `memberships` so the frontend can route the user
straight into their primary org. The `X-Org-Id` header pattern lets a single
user switch orgs without a second sign-in.

→ JWT vs session reasoning in [ADR-0002](../adr/0002-jwt-stateless-vs-sessions.md).

## Billing without footguns

Stripe webhooks have at-least-once delivery. The handler is therefore
**idempotent by event id**:

```ts
const seen = await prisma.processedWebhook.findUnique({ where: { id: event.id } });
if (seen) return false;                       // dedupe
// … process …
await prisma.processedWebhook.create({ data: { id: event.id, type } });
```

Two more important details:

- The webhook route is mounted **before** the global `express.json()` middleware
  so the raw body is available for `stripe.webhooks.constructEvent` signature
  verification. Skipping this is the most common Stripe integration bug.
- Subscriptions are stored in our own `Subscription` table so the application
  never has to round-trip Stripe to check a user's plan.

## Background work

Queues live in Redis via BullMQ. The producer-consumer split:

```mermaid
sequenceDiagram
  participant API
  participant Redis as Redis (BullMQ)
  participant Worker
  participant External
  API->>Redis: queues.email.add({to, subject, body})
  Worker->>Redis: consume next job
  Worker->>External: SMTP / Postmark / Resend
  External-->>Worker: 250 OK
  Worker->>Redis: ack
```

Failure handling:
- Transient (5xx): BullMQ retries with exponential backoff, max 5 attempts.
- Permanent (4xx): logged and skipped — we never DoS a customer endpoint.
- Catastrophic: jobs land in a dead-letter queue surfaced in Bull Board.

→ BullMQ vs pg-boss in [ADR-0003](../adr/0003-bullmq-vs-pgboss.md).

## Observability stack

Three pillars, lean version:

| Pillar | Tool | What you get |
|---|---|---|
| Logs | `pino` JSON → stdout → host collector | Request id, user id, org id on every line |
| Errors | Sentry | Stack traces with `requestId` tagged |
| Metrics | Bull Board + Postgres `pg_stat_statements` | Queue depth, slow queries |

Every request gets a `requestId` from `AsyncLocalStorage`. The id is echoed in
the `X-Request-Id` response header and embedded in every log line and error
envelope (`error.requestId`). When a customer reports "id `abc-123` failed at
14:02 UTC" you have one grep to find the whole trace.

## CI/CD

```mermaid
flowchart LR
  PR[Pull Request] --> LINT[ESLint]
  PR --> TYPE[tsc --noEmit]
  PR --> UNIT[vitest + coverage]
  PR --> E2E[Playwright e2e]
  LINT & TYPE & UNIT & E2E --> BUILD[docker compose build]
  BUILD --> MERGE[Mergeable green]
  MERGE -->|main push| DEPLOY[Auto deploy]
```

The e2e job spins up the full `docker compose` stack inside the runner, seeds
the DB, and runs Playwright against the real frontend. Slower than mocks, but
catches the integration bugs that mocks always miss.

## What's deliberately out of scope (and why)

- **OAuth / SSO** — not free, not the bottleneck for <100 paying customers.
- **i18n** — would shape DB columns; defer until first non-English design partner.
- **Real-time / Websockets** — adds a sticky-session ops requirement. Polling
  is fine until a feature actually needs it.
- **AI features** — fashion-driven; the boilerplate must outlive the trend.

## Where to go next

- [Scaling this to 10,000 users](./scaling-to-10k-users.md) — quantified
  bottleneck analysis with concrete next steps.
- [ADR index](../adr/) — every architectural decision with context and
  revisit triggers.
