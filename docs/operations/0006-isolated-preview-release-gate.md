# Isolated development release gate

Keep the PR in draft while hosted isolation is unavailable. A passing local run
does not authorize a hosted write, a merge, or production promotion. Preview
access controls do not isolate a database. Never use a shared-project preview
for writes, even with synthetic accounts.

## Local development and CI

Use Node 22, npm 11.21.2, Supabase CLI 3.4.0 and a Docker-compatible runtime
on a trusted machine. Use a clean disposable checkout with no linked project,
hosted environment files or provider tokens. Never pull hosted settings or
copy production data. Bind published container ports to loopback. For Docker
on a workstation, use a dedicated network as follows.

```sh
npm ci
docker network create -o com.docker.network.bridge.host_binding_ipv4=127.0.0.1 novara-local
supabase start --network-id novara-local
supabase test db
NOVARA_LOCAL_INTEGRATION=1 NOVARA_ISOLATED_TEST=1 npm test -- tests/local-supabase.test.ts
npm test
```

The local suite creates disposable accounts, a workspace and chat fixtures.
It reads credentials from the running CLI in memory. Keep CLI output private.
The ordinary unit run skips this suite. CI must show the dedicated integration
step actually ran and passed. On a fresh stack, startup applies migrations.
Stop with `supabase stop` and remove the dedicated Docker network when finished.
CI discards only its own ephemeral volumes. Never reset a linked project.

For interactive use copy .env.example to .env.local and fill in only the local
publishable key and the server-only local secret in SUPABASE_SERVICE_ROLE_KEY.
Use http://localhost:3000 with http://127.0.0.1:54321. Keep isolated mode on,
generation and search off, and all provider keys empty. Mailpit at
http://127.0.0.1:54324 captures the two local Auth flows. Do not tunnel this
stack to hosted deployments.

Verify the following on the candidate commit.

- Application CI passes audit, lint, typecheck, unit tests and build. The
  database job passes migrations, pgTAP and the local application test.
- Test missing/conflicting settings, blocked SDK construction, session cookies,
  signup and recovery code exchange, changed passwords, refresh and logout.
- Verify the owner can save and delete a chat. A second account cannot see
  private workspaces or messages, edit another chat or submit a prompt to it.
- Run usage reservation, replay, failure and persistence tests with synthetic
  inputs and test doubles. No live generation, external search or real email.
- Check browser navigation and protected routes separately. In-memory Next
  request mocks cannot prove deployed cookie, proxy or browser behavior.

## Independent hosted gate

1. Obtain explicit authorization and confirm separate zero-cost capacity. No
   changes to production, billing or other projects. Start from migrations and
   synthetic accounts only. Never copy hosted users, secrets or production rows.
2. Independently confirm distinct NOVARA_PREVIEW_SUPABASE_REF and
   NOVARA_PRODUCTION_SUPABASE_REF. Configure them only for the approved Preview
   branch, with the canonical NEXT_PUBLIC_SUPABASE_URL and matching
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Set the separate server-only
   NOVARA_PREVIEW_SUPABASE_SERVICE_ROLE_KEY for that branch. Review inherited
   secrets before deployment. The guard checks the URL, not key provenance.
3. Verify VERCEL_ENV is preview, omit NOVARA_ISOLATED_TEST and set
   NEXT_PUBLIC_SITE_URL to the exact HTTPS branch or deployment origin.
   Allow only its /auth/callback and /auth/callback?flow=recovery redirects
   in the independent Auth project. Disable providers and search. Require
   Preview access protection and verify the branch and project identities.
4. On a fresh preview deployment verify missing or mismatched refs disable all
   clients, then verify login, recovery, refresh, logout, protected routes and
   two-user CRUD. Record the commit, checks and redacted results. Never record
   tokens or email links. Old deployments retain their settings.
5. Require current CI, human review and separate owner approval before any
   integration into develop. No promotion to main. If isolation is uncertain,
   stop testing, keep the guard in place and disable preview-only credentials
   and rebuild only the affected preview after approval. Never restore a shared
   database as a fallback.
