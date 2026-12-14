# Contributing to NOVARA

## Development workflow

1. Start from the latest `main`.
2. Create a focused branch using `feature/`, `fix/`, `docs/`, or `chore/`.
3. Keep changes small enough to review independently.
4. Add or update tests for behavior changes.
5. Run the checks documented by the affected package before opening a pull request.
6. Open a pull request against `main`; do not push implementation work directly to `main`.

## Pull requests

Every pull request should explain:
- The problem being addressed and why it matters.
- The implementation and relevant alternatives considered.
- How it was tested, including checks not run.
- Security, privacy, data migration, operational, and cost implications.
- Any follow-up work or known limitations.

Do not merge a pull request merely because its checks pass. A human reviewer must assess correctness, scope, and product authorization.

## Security and secrets

- Never commit credentials, API keys, tokens, private keys, customer data, or production exports.
- Use environment variables and an approved secret manager for runtime secrets.
- Report suspected vulnerabilities privately using the process in [SECURITY.md](SECURITY.md).
- Do not weaken authorization or tenant boundaries to make tests pass.

## Architecture

Prefer a modular monolith until measured operational or organizational needs justify service separation. New dependencies and infrastructure must have a clear owner, purpose, maintenance plan, and cost rationale.
