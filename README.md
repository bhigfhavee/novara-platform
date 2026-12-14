# NOVARA Platform

NOVARA's unified software ecosystem and connected product platform.

## Current status

The repository contains the initial engineering baseline and an early Next.js application scaffold. The landing page is informational only: it does not imply that account services, product integrations, or backend capabilities are operational.

## Requirements

- Node.js 22 (Next.js requires Node.js 20.9 or later)
- npm 10 or a compatible npm release

## Local development

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env.local` if local environment configuration is needed.
3. Start the development server: `npm run dev`
4. Open [http://localhost:3000](http://localhost:3000).

## Quality checks

- `npm run lint`
- `npm run typecheck`
- `npm run build`

GitHub Actions runs dependency installation, a high-severity dependency audit, lint, type checking, and a production build for pull requests targeting `main` and pushes to `main`.

**Lockfile bootstrap:** until `package-lock.json` is committed, CI generates one and uploads it as the `novara-package-lock` workflow artifact. Download and review that artifact, then commit the lockfile. After it exists in the repository, CI uses `npm ci` against the committed lockfile. The bootstrap behavior is transitional and should be removed once the lockfile is committed.

## Architecture and security

See:
- [Architecture overview](docs/architecture/overview.md)
- [Initial threat model](docs/security/threat-model.md)
- [Engineering foundation ADR](docs/decisions/0001-engineering-foundation.md)
- [Contribution guide](CONTRIBUTING.md)
- [Security policy](SECURITY.md)

The architecture ADR remains proposed pending owner approval. No production services or credentials are configured.
