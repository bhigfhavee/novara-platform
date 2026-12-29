# Contributing to NOVARA

## Branch strategy

- `develop` is the [integration branch](docs/operations/0004-integration-branch-workflow.md).
- `main` is reserved for owner-approved production releases. Do not use it as the routine development target.
- Start new work from the latest `develop` branch.
- Create a focused branch using `feature/`, `fix/`, `docs/`, or `chore/`.
- Open pull requests against `develop` unless the owner explicitly approves a different target.
- Changes intended for production must be promoted from the development branch to `main` through a separately reviewed, owner-approved release pull request.

## Development workflow

1. Fetch the latest `develop`.
2. Create a focused branch from it.
3. Keep changes small enough to review independently.
4. Add or update tests for behavior changes.
5. Run the checks documented by the affected package before opening a pull request.
6. Explain dependencies on other branches or pull requests; avoid unnecessary stacked pull requests.

## Pull requests

Every pull request should explain:
- The problem being addressed and why it matters.
- The implementation and relevant alternatives considered.
- How it was tested, including checks not run.
- Security, privacy, data migration, operational, and cost implications.
- Any follow-up work or known limitations.

Integration into `develop` requires passing application and database checks. A human reviewer must assess correctness, scope, and product authorization before merge.

## Security and secrets

- Never commit credentials, API keys, tokens, private keys, customer data, or production exports.
- Use environment variables and an approved secret manager for runtime secrets.
- Report suspected vulnerabilities privately using the process in [SECURITY.md](SECURITY.md).
- Do not weaken authorization or tenant boundaries to make tests pass.

## Architecture

Prefer a modular monolith until measured operational or organizational needs justify service separation. New dependencies and infrastructure must have a clear owner, purpose, maintenance plan, and cost rationale.
