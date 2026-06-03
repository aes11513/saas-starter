# Contributing

Thanks for your interest. The bar for merges:

## Required for every PR

1. `npm run lint && npm test` passes in `apps/api`.
2. `npm run build` succeeds in `apps/web`.
3. Coverage doesn't drop more than 2 percentage points.
4. If the change is tenant-scoped, the PR checklist's **"Tenancy boundary
   checked"** item must be ticked.
5. Architectural change → matching `docs/adr/NNNN-…md` entry.

## Local setup

```bash
cp .env.example .env
docker compose up --build
# Frontend → http://localhost:3000
# API     → http://localhost:4000/api/v1
# Bull Board (jobs) → not exposed by default; uncomment in docker-compose.yml
```

Demo creds: `demo@alextod.dev` / `demo1234`.

## Running just one part

```bash
# Database only
docker compose up db redis

# Then in two terminals:
cd apps/api && npm run dev
cd apps/web && npm run dev
```

## Migrations

```bash
cd apps/api
npx prisma migrate dev --name describe_what_changed
```

The migration **must** be backwards-compatible (additive). For destructive
changes use the two-step pattern: ship the additive change, deploy, backfill,
then ship the removal in a follow-up PR.

## Commit conventions

[Conventional Commits](https://www.conventionalcommits.org/) — `release-please`
derives the changelog and version bump from your commit messages.

- `feat: add invite acceptance flow` → minor bump
- `fix: prevent double-charging on Stripe retry` → patch bump
- `feat!: drop legacy /v0 routes` → major bump
- `chore`, `docs`, `refactor`, `test` → no version bump

## Security

See [SECURITY.md](./SECURITY.md).
