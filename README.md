# NOVARA Platform

NOVARA's unified software ecosystem and connected product platform.

## Current status

The repository contains the initial engineering baseline and an early Next.js application scaffold. The landing page is informational only: account services, product integrations, and backend capabilities are not operational.

NOVARA Intelligent is the intended first commercial product direction. Its first vertical slice is documented as a proposal in [the product specification](docs/product/0001-intelligent-first-vertical-slice.md); it is not yet owner-approved or implemented.

## Branch strategy

- `feature/engineering-foundation` is the canonical development and integration branch.
- `main` is reserved for owner-approved production releases.
- Routine feature and fix pull requests target `feature/engineering-foundation`.
- Promotion to `main` requires a separately reviewed and owner-approved release pull request.

See [CONTRIBUTING.md](CONTRIBUTING.md) for the development workflow.

## Requirements

- Node.js 22 (the project CI runs on Node.js 22).
- npm compatible with the committed lockfile. GitHub Actions currently uses npm 11.21.2 for deterministic lockfile generation and installation.

## Local development

1. Install dependencies from the committed lockfile: `npm ci`.
2. Copy `.env.example` to `.env.local` if local environment configuration is needed.
3. Start the development server: `npm run dev`.
4. Open [http://localhost:3000](http://localhost:3000).

## Quality checks

Run these before opening or updating a pull request:

- `npm run lint`
- `npm run typecheck`
- `npm test`
- `npm run build`

GitHub Actions runs dependency installation, a moderate-severity npm audit, lint, TypeScript checking, automated tests and a production build for pull requests targeting `feature/engineering-foundation` or `main`, pushes to those branches, and manual dispatch.

## Dependency lockfile automation

The `bootstrap-lockfile.yml` workflow runs on relevant changes to `package.json` or its own workflow file on `feature/engineering-foundation`. It regenerates `package-lock.json`, installs from it, runs the security and quality checks, and commits the lockfile only after all checks pass. When it creates a new lockfile commit, it dispatches the normal CI workflow against that branch.

The bootstrap workflow requires `contents: write` to commit the lockfile and `actions: write` to dispatch CI. Keep it restricted to the development branch and review any changes to its permissions or commands. The normal CI workflow uses read-only repository permissions.

## Architecture, product and security

See:
- [Architecture overview](docs/architecture/overview.md)
- [Initial threat model](docs/security/threat-model.md)
- [Engineering foundation ADR](docs/decisions/0001-engineering-foundation.md)
- [Proposed NOVARA Intelligent first vertical slice](docs/product/0001-intelligent-first-vertical-slice.md)
- [Contribution guide](CONTRIBUTING.md)
- [Security policy](SECURITY.md)

The architecture ADR and first product slice remain proposed pending owner approval. No production services or credentials are configured.
