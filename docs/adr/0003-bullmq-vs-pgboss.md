# ADR-0003: BullMQ (Redis) over pg-boss (Postgres) for background jobs

- **Status:** Accepted
- **Date:** 2026-05-24

## Context

We need a background job system for: welcome emails, customer webhook delivery
with retries, and eventually scheduled report generation.

Top contenders:

| | BullMQ | pg-boss | SQS |
|---|---|---|---|
| Backend | Redis | Postgres | AWS-managed |
| Ops burden | + 1 service | 0 extra | 0 extra (cost) |
| Throughput | very high | high | very high |
| Visibility tooling | Bull Board, mature | limited | CloudWatch only |
| Cron jobs | yes | yes | EventBridge |
| Vendor lock-in | none | none | AWS |

## Decision

**BullMQ + Redis** for v1.

## Consequences

### Positive
- We already need Redis for rate limiting. No new dependency.
- Bull Board provides instant UI visibility for failed jobs — invaluable during
  the early-incident phase.
- Retry policies (exponential backoff, max attempts, DLQ) are first-class.

### Negative
- Redis becomes a critical dependency. **Mitigation:** managed Redis (Upstash /
  Elasticache) with snapshot backups. Job state is replayable from Postgres
  source-of-truth (e.g. unsent invites are queryable from the `Invite` table).
- Lose the "one database, one transaction" property: enqueuing a job after a
  DB write can succeed in DB but fail in Redis. **Mitigation:** outbox pattern
  for critical jobs (write to a `jobs_outbox` table inside the DB transaction,
  a poller drains it into Redis). Not implemented in v1 — the only critical
  job (Stripe webhook follow-ups) is replayable from `ProcessedWebhook`.

## Revisit triggers

- Operating a second Redis cluster becomes painful → consider pg-boss to fold
  everything back into Postgres.
- Cross-region replication need → SQS / SNS becomes more attractive.
