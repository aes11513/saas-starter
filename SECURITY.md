# Security Policy

## Supported versions

Only the latest `main` is supported. Tagged releases are best-effort.

## Reporting a vulnerability

Please **do not** open a public GitHub issue.

Email `hello@alextod.com` with:

- A description of the issue and its impact.
- Steps to reproduce, or a proof-of-concept.
- Any related logs / request ids.

You will receive an acknowledgement within 48 hours. A fix or mitigation
timeline within 7 days.

## Hardening that is already in place

- `helmet` security headers on all responses.
- `bcrypt` (cost 10) password hashing.
- JWT signed `HS256` with a 16+ char secret; secret enforced at boot.
- Stripe webhook signature verification on the raw body.
- Per-IP rate limiting on auth endpoints.
- `pino` log redaction for `authorization`, `cookie`, `password`, `passwordHash`.
- CodeQL scan in CI.
- Dependabot weekly security updates.
- Tenancy boundary enforced server-side in `requireOrg` middleware.

## Hardening on the roadmap

- HTTP-only refresh-token cookie + global revocation table.
- Per-org Postgres RLS as defence-in-depth.
- WebAuthn / passkey support for the admin surface.
