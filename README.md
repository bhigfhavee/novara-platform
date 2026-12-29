# NOVARA Platform

NOVARA is an independent software product created and owned by **[Bhigfhavee](https://github.com/bhigfhavee)**. [JAYJAYTGG (@JJTGG)](https://github.com/JJTGG) was invited by the owner to provide technical assistance and contribute to development. Contributor involvement does not imply joint product ownership.

NOVARA Hub brings account settings, workspaces, projects and applications together. Noxaya is NOVARA’s AI assistant.

[Application source](src/app) · [Database migrations](supabase/migrations) · [Database tests](supabase/tests/database) · [Pull requests](https://github.com/bhigfhavee/novara-platform/pulls?q=is%3Apr) · [Checks](https://github.com/bhigfhavee/novara-platform/actions)

## What’s in `develop`

- **Hub** (`/app`) includes an application directory, workspaces and projects. The app supports email/password sign-in, password recovery, account settings and system, light and dark themes. Private routes verify the user on the server.
- **[Noxaya](src/app/app/intelligent)** is a development preview. It retains the `/app/intelligent` route and the internal `intelligent` name. Users can create, rename and delete chats, search recent chat titles and browse saved messages. The composer accepts text from TXT, PDF and DOCX files.
- **Private social profiles** are behind a feature flag. The broader [social roadmap](docs/product/0002-integrated-social-ecosystem.md) describes planned work. The directory labels other planned applications “Coming soon”.

### Noxaya preview limits

To generate replies, the [message handler](src/app/api/app/intelligent/conversations/%5BconversationId%5D/messages/route.ts) checks that generation is enabled, a provider is configured (OpenAI or Cloudflare Workers AI) and the user has preview access and available quota. [Web search](src/lib/ai/web-search.ts) has separate configuration and usage limits. When enabled, it can retrieve results from Exa and link sources in replies.

Use non-sensitive test data. Extracted document text becomes part of the saved message and can be sent to the AI provider. Web search can send the question to Exa.

These capabilities describe the code on `develop`. Verify authentication, saved replies and search citations on the intended deployment before release. See the [authentication assessment](docs/security/authentication-posture.md) for additional checks.

## Branch strategy

- Start routine work from `develop` and open pull requests back to `develop`. Integration requires human review and passing application and database checks.
- Reserve `main` for releases. Promotion from `develop` requires a separate release pull request, review and explicit owner approval.

See the [integration workflow](docs/operations/0004-integration-branch-workflow.md) and [contribution guide](CONTRIBUTING.md).

## Requirements

- Node.js 22 (the project CI runs on Node.js 22).
- npm compatible with the committed lockfile. CI uses npm 11.21.2.

## Local development

1. Run `npm ci` to install dependencies from the committed lockfile.
2. For authenticated routes, copy `.env.example` to `.env.local` and use an isolated development Supabase instance with the project migrations. Keep credentials out of Git.
3. Run `npm run dev` to start the development server.
4. Open [http://localhost:3000](http://localhost:3000).

## Quality checks

Before opening or updating a pull request, run the following checks.

- `npm audit --audit-level=moderate`
- `npm run lint`
- `npm run typecheck`
- `npm test`
- `npm run build`

[CI](.github/workflows/ci.yml) installs dependencies and runs the checks above. [Database tests](.github/workflows/database-tests.yml) run the migration chain and pgTAP suite in an isolated Supabase instance. Both workflows include pull requests targeting `develop` or `main`, pushes to those branches, manual dispatch and selected legacy triggers.

## Dependency lockfile automation

The [bootstrap workflow](.github/workflows/bootstrap-lockfile.yml) only runs on pushes to `feature/engineering-foundation` that change `package.json` or the workflow itself. Its write job can commit a validated lockfile to that legacy branch. It does not dispatch CI or update `develop`. Include any required `package-lock.json` changes in your pull request.

## Architecture, product and security

- [Architecture overview (proposal)](docs/architecture/overview.md)
- [Initial threat model](docs/security/threat-model.md)
- [Engineering foundation ADR (proposed)](docs/decisions/0001-engineering-foundation.md)
- [Noxaya branding and route continuity](docs/product/0003-noxaya-brand-identity.md)
- [Original NOVARA Intelligent proposal](docs/product/0001-intelligent-first-vertical-slice.md) — the proposed scope still requires owner approval.
- [Security policy](SECURITY.md)
