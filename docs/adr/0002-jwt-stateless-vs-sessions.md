# ADR-0002: Stateless JWTs over server-side sessions (for now)

- **Status:** Accepted
- **Date:** 2026-05-24

## Context

The auth system needs to identify users across HTTP requests. Two camps:

- **JWT in `Authorization: Bearer`** — stateless, no Redis hit per request.
- **Opaque session id in cookie + server session store** — instantly revocable,
  smaller token, browser-native.

The product surface is **API-first**: a web frontend, future mobile, and
customer-facing API keys. We have no logout-everywhere requirement in the
first six months.

## Decision

- User auth: short-lived JWT (7 days), signed HS256 with `JWT_SECRET`.
- Token transport: `Authorization: Bearer …` header. **No** auth cookies.
- API key auth: hashed key in DB (`bcrypt`), checked per request.

## Consequences

### Positive
- No Redis round-trip on the hot path. Auth middleware is a single DB hit
  (and that's only to confirm the user wasn't deleted — could be elided behind
  a 30-second LRU cache).
- Same auth model works for browser, mobile, server-to-server.

### Negative
- **Revocation is hard.** Compromised token is valid until expiry. **Mitigation:**
  short TTL (7d) + the `requireAuth` middleware does a DB lookup, so deleting a
  user invalidates their tokens immediately. (We trade one DB hit for revocation
  correctness — explicit trade-off.)
- No "logout everywhere" UX without a token version column. **Acceptable for
  v1.** When we add it, the change is one `users.tokenVersion` column + one
  comparison in `verify`.

## Revisit triggers

- Compliance contract requires immediate global revocation → add token version.
- Per-request DB lookup shows up in p99 profiles → add LRU cache.
