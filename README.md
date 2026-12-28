# NOVARA Platform

NOVARA is an independent software product created and owned by **[Bhigfhavee](https://github.com/bhigfhavee)**. [JAYJAYTGG (@JJTGG)](https://github.com/JJTGG) was invited by the owner to provide technical assistance and contribute to development. Contributor involvement does not imply joint product ownership.

NOVARA's unified software ecosystem and connected product platform.

## Current status

The repository now contains a working Hub foundation alongside the public landing page. Implemented application paths include email/password account flows, server-verified private routes, adaptive System/Light/Dark appearance, persisted workspaces and projects, role-aware workspace/project renaming, and authenticated account profile settings. These are application code capabilities; hosted end-to-end verification and production readiness remain separate release gates.

The connected Supabase project currently backs Hub development. Its existing Hub tables use row-level security and least-privilege grants. Do not infer that all Auth dashboard settings, hosting configuration, backups, operational monitoring, or production controls have been completed. See the [authentication and account-security posture](docs/security/authentication-posture.md) for verified controls and remaining release gates.

NOVARA Intelligent remains the intended first commercial product direction. Its first vertical slice is documented as a proposal in [the product specification](docs/product/0001-intelligent-first-vertical-slice.md); it is not owner-approved and must not be treated as an implementation or launch authorization. The current Intelligent route remains a development placeholder; provider credentials and a customer-approved workflow are not configured.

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
