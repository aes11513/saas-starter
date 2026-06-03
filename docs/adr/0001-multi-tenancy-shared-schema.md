# ADR-0001: Multi-tenancy via shared schema with `orgId` discriminator

- **Status:** Accepted
- **Date:** 2026-05-24
- **Author:** Alex Tod

## Context

A B2B SaaS has to isolate tenants. There are three established patterns:

1. **Database-per-tenant** — strongest isolation, highest ops cost. Migrations
   fan out. Cross-tenant analytics require a separate warehouse.
2. **Schema-per-tenant** — middle ground. Migrations still fan out. Postgres
   connections balloon if tenants > a few hundred.
3. **Shared schema with `orgId` column** — single migration, easy analytics,
   isolation lives in application code.

We're optimizing for **time-to-first-customer** and assume <1k tenants for the
first 18 months.

## Decision

We use **shared schema** with an `orgId` foreign key on every tenant-owned row.
Application code never accepts a tenant boundary as user input — it is **always
derived from the authenticated request context** (`X-Org-Id` header + verified
membership in `requireOrg` middleware).

```ts
const events = await prisma.event.findMany({
  where: { orgId: req.org!.id, … },   // tenancy filter is non-negotiable
});
```

## Consequences

### Positive
- One migration per change, applied once.
- Cross-tenant analytics queries (billing rollups, churn cohorts) are SQL away.
- Connection pool stays small.

### Negative
- A missing `orgId` filter is a data leak. **Mitigations:**
  - All tenant-scoped routes go through `requireOrg` which sets `req.org.id`.
  - PR template enforces "tenancy boundary checked" item.
  - Playwright e2e `multi-tenant-isolation.spec.ts` asserts cross-org access
    returns 403. This runs in CI on every PR.
- No noisy-neighbour isolation at the DB level. **Mitigation:** statement
  timeouts + `pg_stat_statements` monitoring. If a noisy tenant emerges, the
  upgrade path is to move *that one* org to its own schema; the application
  code already routes by `orgId` so the change is contained.

## Alternatives considered

- **Row-level security (RLS)** in Postgres. Powerful but failure mode is
  silent: a missing `SET app.current_org` simply returns 0 rows, hiding bugs.
  We may layer RLS on top later as a defence-in-depth.
- **Citus / sharding** by `orgId`. Premature for <1k tenants.

## Revisit triggers

- Pass 500 active tenants → reassess connection pool sizing.
- Any cross-tenant data incident → escalate to schema-per-tenant for affected
  tenant.
