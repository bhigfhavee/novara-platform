# NOVARA Intelligent — usage control foundation

**Status:** Implemented on a feature branch; pending CI and review. No policy limits are seeded, no provider request is enabled, and no connected Supabase migration has been applied.

## Scope

This increment establishes a database-enforced control plane for future generation requests:

- Versioned user and workspace usage policies; enabled policies require an explicit approver and approval timestamp.
- Atomic request reservations before provider invocation.
- Per-window request, input-token and output-token ceilings.
- Per-request prompt/output bounds and concurrent-request ceilings.
- Idempotency for reservations and provider-usage commits.
- Durable provider/model/token usage events.
- Explicit release of reservations after definite provider failures.
- A reconciliation-required state that continues consuming quota/concurrency after an ambiguous provider timeout.
- Service-role-only RPCs with no direct table access for API roles or service_role.

When a request belongs to a workspace, both the user policy and workspace policy must be active. Missing policies fail closed. No policies are seeded by this migration.

## Accounting lifecycle

1. The trusted server authenticates the user and validates conversation ownership.
2. The server estimates a conservative input-token reservation and supplies the requested output-token ceiling and an idempotency key.
3. The server invokes `public.reserve_intelligent_usage` before any provider call.
4. The function serializes same-key requests and locks policy rows to prevent concurrent quota oversubscription.
5. On provider success, the server invokes `public.commit_intelligent_usage` with provider-reported usage. If usage metadata is absent, it must commit the conservative reserved input estimate and requested output ceiling rather than zero or an unmetered event.
6. On a definite provider failure, the server invokes `public.release_intelligent_usage`. On an ambiguous timeout, it invokes `public.mark_intelligent_usage_uncertain`; that reservation continues consuming quota and concurrency until reconciled.
7. A normal expired reservation is no longer counted as active. If the provider outcome is ambiguous, the server must mark it reconciliation-required before the lease expires; it remains counted until a definitive commit or release. The original provider call may still commit after the TTL.

## Trust boundaries

- All ledger tables have RLS enabled and no direct grants to anon, authenticated or service_role.
- Only service_role can execute the three narrowly scoped SECURITY DEFINER RPCs in the exposed public schema; anon and authenticated have no EXECUTE privilege.
- RPCs verify the JWT role, use an empty search_path, fully qualify object names, validate ownership and workspace membership, and bound caller inputs.
- The user ID passed to the RPC must come from the authenticated server session, never from browser input.
- No prompts, completions, credentials or personal content are stored in the usage ledger. Conversation deletion does not erase usage events; only the opaque conversation UUID remains. Account deletion cascades the account's ledger records.
- Idempotency keys are scoped to owner ID and parameter mismatches are rejected. Provider and model are bound at reservation time so a retry cannot silently switch providers or models.
- Usage commits are append-only and unique per reservation.

## Deliberate exclusions

- No subscription prices, token allowances or final plan entitlements are invented. Policy rows are versioned and require approval metadata before activation.
- No monetary cost or spend ceiling is calculated: a reviewed, versioned provider/model price schedule and owner-approved budget policy are still required.
- No quota policy is seeded. Until approved policies are configured, reservation attempts are denied.
- No generation route, provider secret or API invocation is added in this increment.
- No background expiry worker is required for correctness; active queries ignore expired reservations. A later maintenance task may archive old records.
- This migration is not approved for application to the connected Supabase project until Bhigfhavee confirms project ownership/environment and backup/recovery readiness.

## Red-team review

- **CRITICAL:** A reservation RPC must never be exposed to authenticated browser clients. The migration revokes execute and table privileges and tests this boundary.
- **HIGH:** The server must estimate input usage conservatively. Under-reservation can permit one request to exceed a policy window; provider-reported actual usage is recorded and future requests are blocked against actual totals.
- **HIGH:** A provider timeout may be ambiguous (provider may have completed work). The server must mark the reservation reconciliation-required and reconcile with the same idempotency key; it must not release or retry with a new key.
- **HIGH:** No monetary spend control exists until a trusted price schedule is approved and versioned.
- **MEDIUM:** Expired reservation rows remain in storage; they are excluded from active accounting and can be cleaned up in a later retention job.
- **MEDIUM:** Policy changes must disable the prior enabled policy and activate a new version transactionally.

