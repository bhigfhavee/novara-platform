# Isolated development release gate

Preview authorization and database isolation are separate controls. Existing shared-project previews must not be used for write tests, even with synthetic accounts. This branch refuses all Supabase clients in a Vercel preview unless the canonical URL matches an explicitly configured separate project reference and differs from the configured production reference. Standard local development is loopback-only. Set NOVARA_ISOLATED_TEST=1 for isolated local runs. This prevents an accidental copied remote URL, not a malicious administrator who changes the reference configuration.

## Before enabling a hosted preview
- Verify a separate no-cost development project is available and authorized. Do not reuse the production project, keys, data or service role.
- Configure preview-scoped values only: NOVARA_PREVIEW_SUPABASE_REF, NOVARA_PRODUCTION_SUPABASE_REF, NEXT_PUBLIC_SUPABASE_URL, matching publishable and service role keys. Confirm both refs independently; never commit references or credentials.
- Apply migrations to the isolated database only. Use synthetic users and disable chargeable providers and search. Confirm that an absent/mismatched reference disables access.
- Require passing application and isolated database CI and a review before integrating into develop. Do not promote to main. No production project, database, deployment, domain or environment settings may change under this release plan.
- Validate authentication and synthetic CRUD only in the independent environment. Record results and rollback by removing preview-only variables or reverting the development patch. Existing production settings are out of scope.

## Local regression
Run npm test and the isolated database workflow. Run the local Supabase stack with a loopback URL; do not connect to a remote production database. Use provider test doubles. No production claims follow from static tests.
