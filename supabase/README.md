# Supabase database setup

The application integration targets Supabase Auth and Postgres. No NOVARA-owned Supabase project is currently connected.

1. Connect or create a dedicated NOVARA project under the correct company-owned account.
2. Confirm region, plan, backups, data-processing terms, and recurring cost before provisioning.
3. Generate a timestamped migration with `supabase migration new hub_workspace_core`.
4. Move the reviewed SQL from `schema.sql` into that migration and apply it to a non-production project first.
5. Configure `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
6. Verify signup, email confirmation, sign-in, workspace/project creation, and cross-user isolation before production use.

Never use an unrelated personal project for NOVARA customer data. Never expose a secret or service-role key in a browser variable.
