# GitHub Setup (one-time, after first push)

These are the settings that make the repo *look* like a production project to
recruiters. Do them once.

## 1. Branch protection on `main`

Settings → Branches → Add rule for `main`:

- [x] Require a pull request before merging
  - [x] Require 1 approval (or set to "Allow specified actors to bypass" for solo repos)
- [x] Require status checks to pass
  - Required checks: `api`, `web`, `e2e`, `codeql`
  - [x] Require branches to be up to date
- [x] Require conversation resolution before merging
- [x] Require signed commits *(optional but a strong signal)*
- [x] Do not allow bypassing the above settings

## 2. Enable security features

Settings → Code security and analysis:

- [x] Dependency graph
- [x] Dependabot alerts
- [x] Dependabot security updates
- [x] CodeQL (already wired in `ci.yml`)
- [x] Secret scanning + push protection

## 3. Required secrets

Settings → Secrets and variables → Actions:

| Name | Where to get it |
|---|---|
| `SENTRY_DSN` *(optional)* | sentry.io project settings |
| `STRIPE_SECRET_KEY` *(optional, for e2e against real Stripe)* | dashboard.stripe.com/test/apikeys |

## 4. Repo metadata

- About → fill in description: *"Production-ready multi-tenant SaaS boilerplate. Next.js + Express + Postgres + Stripe + BullMQ."*
- Add topics: `saas`, `boilerplate`, `nextjs`, `express`, `prisma`, `postgresql`, `stripe`, `multi-tenant`, `typescript`, `docker`
- Pin the repo on your profile.

## 5. Releases via release-please

After merging the first conventional commit to `main`, release-please opens a
"chore: release" PR. Merging it cuts a tagged release and updates the
changelog. Recruiters love seeing tagged releases.
