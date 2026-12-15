# NOVARA Intelligent — server usage-ledger client

**Status:** Implemented on a feature branch; pending CI and review. No service-role secret has been configured, no generation route calls this module, and no provider request is enabled.

## Implementation

- `src/lib/supabase/admin.ts` creates a typed Supabase admin client using `SUPABASE_SERVICE_ROLE_KEY`.
- The module imports `next/headers` and requires server request context, preventing accidental use from Client Components.
- `src/lib/ai/usage-ledger.ts` exposes a typed factory for the reserve, commit, release and mark-uncertain RPCs.
- Database errors are mapped to stable application error categories; raw SQL messages are not copied into the application error message.
- `src/lib/supabase/types.ts` describes the usage tables and public RPC signatures.
- Unit tests exercise RPC argument mapping, provider/model binding, reconciliation state, quota errors, release and empty responses.

## Security boundaries

- The service-role key is read only from the server environment and is never returned from a function.
- The admin client is not created at module load and is not used by browser code.
- The usage client only calls the restricted RPC surface; it does not directly read or mutate ledger tables.
- The server must derive `ownerId` from the authenticated session. Never accept it as authoritative browser input.
- No service-role key, provider key, or other secret is committed or added to deployment settings.
- If `SUPABASE_SERVICE_ROLE_KEY` is missing, client creation fails closed.

## Not enabled

- No chat action or API route calls this module yet.
- No AI generation or provider request is performed.
- No policy values are seeded.
- No migration is applied to the connected Supabase project.
- No production deployment is made.

Before wiring generation, confirm Supabase project ownership/environment with Bhigfhavee, configure the secret through the approved deployment secret manager, and complete the provider privacy/terms review.
