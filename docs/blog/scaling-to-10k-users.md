# Scaling the SaaS Starter Kit to 10,000 users

> A practical, **numbers-first** look at where the boilerplate starts to hurt
> and what to change at each milestone. The goal is to make decisions before
> they become emergencies.

---

## Working assumptions

- 10k registered users across ~1.5k orgs (avg 6–7 members / org).
- 30% MAU → 3k daily actives.
- 50 events per active user per day → **150k events/day → ~5M/month**.
- Web tier behind Vercel/Cloudflare — already a non-problem at this scale.

## The four bottlenecks, in the order they arrive

### 1. Postgres connection storm (~500 concurrent users)

**Symptom:** `too many connections` errors. Latency jumps 10×.

**Cause:** Node clusters × Prisma's default pool × worker containers > Postgres
`max_connections` (usually 100 on small managed instances).

**Fix:**
- Run **PgBouncer** in transaction mode in front of RDS. 1000 client connections
  multiplexed onto 30 backend connections.
- Set `DATABASE_URL` to point at PgBouncer; add `?pgbouncer=true` for Prisma.
- Cost: $0 (PgBouncer is free) or $10/mo on a managed offering (e.g. Supavisor).

**Acceptance test:** synthetic load test with 1000 concurrent VUs holding
sessions; p95 stays under 200ms.

### 2. Slow analytics queries (~3M events)

**Symptom:** `/metrics/summary` p95 goes from 80ms to 1.2s.

**Cause:** The composite index `(orgId, type, createdAt)` is still hot, but
**sequential scans** appear when an org has >100k events in the window.

**Fix path (cheapest first):**
1. **Add a covering index** `(orgId, createdAt) INCLUDE (type)` — index-only scan.
2. **Materialise a daily rollup table** populated by a 5-minute cron job. Read
   path goes from `Event` to `EventDailyRollup`. Cardinality drops from millions
   to thousands.
3. If point #2 isn't enough at 50M events: move analytics into **ClickHouse**.
   Keep transactional data in Postgres.

I'd write the rollup as a single `INSERT … SELECT date_trunc(...)` running every
5 minutes, idempotent by primary key `(orgId, day, type)`. ~30 lines.

### 3. Webhook delivery saturates a single Redis (~10k webhooks/hour)

**Symptom:** queue depth grows monotonically, customer endpoints time out at
random.

**Cause:** Default BullMQ concurrency × 1 worker container can't keep up. Worse,
one slow customer (10s response time) blocks a worker slot.

**Fix:**
- Horizontal scale workers: 3 → 6 containers. Linear improvement up to Redis
  CPU saturation.
- **Per-customer rate limit** so one slow endpoint can't starve others. BullMQ
  has built-in `limiter` per worker.
- Move webhook payloads to a dedicated Redis instance separate from rate-limit
  / session data. Different access patterns shouldn't share infrastructure.

### 4. Stripe webhook race (anywhere from day one)

**Symptom:** Customer pays, but their plan still shows FREE. Or vice versa.

**Cause:** Stripe sends `customer.subscription.created` and
`customer.subscription.updated` close together. If two API instances process
them out of order, the row is overwritten with stale data.

**Status in this codebase:** mitigated by the `ProcessedWebhook` idempotency
table (skips duplicates) + `updatedAt`-based optimistic check. For 10k users
this is enough.

**At 100k:** add `event.created` from Stripe as a row-level "logical timestamp"
and refuse to apply an older event after a newer one. ~15 lines.

## The cost curve

| Scale | Web (Vercel) | API (Fly.io 2× 1GB) | Workers (2×) | Postgres | Redis | Total/mo |
|---|---|---|---|---|---|---|
| 100 users | $0 | $5 | $5 | $0 (Neon free) | $0 (Upstash free) | **~$10** |
| 1k users | $0 | $5 | $5 | $20 (Neon Pro) | $10 | **~$40** |
| 10k users | $20 (Pro) | $40 | $40 | $80 (4GB RDS) | $30 | **~$210** |

The wall isn't infrastructure cost — it's the people-time to keep the system
healthy as the request mix changes.

## What I would NOT do prematurely

- **Microservices.** A monolith with two deployment artifacts (`api`, `worker`)
  scales fine to 10k users. Splitting too early multiplies the operational
  burden without solving anything.
- **GraphQL.** REST + a few hand-tuned aggregation endpoints is faster and easier
  to debug. GraphQL becomes useful when you have >5 client teams consuming the API.
- **Kubernetes.** ECS, Fly.io, Render — all are dramatically simpler. Migrate
  when your org genuinely has a platform team to maintain it.

## Three things I'd ship in week one if I knew growth was coming

1. **PgBouncer.** Five minutes of work, prevents the most common outage.
2. **Daily backups verified weekly.** A backup you've never restored is not a
   backup. Add a CI job that pulls last night's dump into an ephemeral DB and
   runs `SELECT count(*)`.
3. **A `/status` page driven by a `StatusComponent` table.** When something
   breaks, you want one place to communicate; you do not want to set it up
   under fire at 2am.

---

## Want this on real infrastructure?

If this stack matches what you're building and you want the production version
— connection pooler, daily rollups, on-call runbooks — that's the work
**alextod.com** does day-to-day. **hello@alextod.com**.
