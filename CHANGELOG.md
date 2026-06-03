# Changelog

All notable changes to this project will be documented in this file.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the
project adheres to [Semantic Versioning](https://semver.org/).

## [1.0.0] - 2026-05-24

### Added — production-ready release
- **Multi-tenancy** with `Organization` / `OrgMember` / `Invite` models.
- **Stripe billing** (test mode) with idempotent webhook handler.
- **Background workers** powered by BullMQ + Redis (email, customer webhook delivery).
- **Sentry** integration + structured `pino` logging with request-id propagation
  via `AsyncLocalStorage`.
- **Redis-backed rate limiter** on auth endpoints.
- **OpenAPI 3.1** spec served from `/openapi.json`.
- **Audit log** written on every state-changing action.
- **Composite Postgres indices** for the analytics aggregation query; uses raw
  `GROUP BY` for index-only scans.
- **Playwright e2e suite** including a multi-tenant isolation regression test.
- **3 Architecture Decision Records** under `docs/adr/`.
- Blog post: *Scaling the SaaS Starter Kit to 10,000 users*.
- Governance: `CODEOWNERS`, `CONTRIBUTING`, `SECURITY`, PR template, Dependabot, CodeQL.

### Changed
- API base path is now `/api/v1` (was `/api`).
- Auth responses include the user's `memberships` array.

### Security
- `helmet`, body size limit, JWT secret minimum length enforced at boot via Zod env validation.

## [0.1.0] - 2026-05-23

### Added
- Initial boilerplate: Next.js + Express + Postgres + Docker + GitHub Actions CI.
- JWT auth (signup / signin / demo) and minimal dashboard / users / analytics pages.
