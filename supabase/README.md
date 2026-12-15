# Supabase database setup

The application integration targets Supabase Auth and Postgres. No NOVARA-owned Supabase project is currently connected to the engineering workflow.

1. Connect or create a dedicated NOVARA project under the correct company-owned account.
2. Confirm region, plan, backups, data-processing terms, and recurring cost before provisioning.
3. Generate a timestamped migration with `supabase migration new hub_workspace_core`.
4. Move the reviewed SQL from `schema.sql` into that migration and apply it to a non-production project first.
5. Configure `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
6. Verify signup, email confirmation, sign-in, workspace/project creation, and cross-user isolation before production use.

Never use an unrelated personal project for NOVARA customer data. Never expose a secret or service-role key in a browser variable.

## Local database tests

The repository includes a local-only Supabase CLI configuration and pgTAP tests for workspace isolation. These tests use an ephemeral local database; they do not connect to or modify a hosted project.

Requirements: Docker and Supabase CLI 3.4.0 or later.

```bash
supabase start
eval "$(supabase status -o env)"
psql "$DB_URL" --set ON_ERROR_STOP=1 --file supabase/schema.sql
supabase test db
supabase stop
```

GitHub Actions runs the same database test flow for pull requests targeting `main` and pushes to `main`. The current CI job applies the reviewed schema snapshot to a clean local stack because a CLI-generated, timestamped migration has not yet been committed. Migration history and non-production hosted verification remain separate release gates.
