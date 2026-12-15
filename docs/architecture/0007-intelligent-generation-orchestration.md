# NOVARA Intelligent — guarded generation orchestration

**Status:** Implemented on `feature/intelligent-generation-orchestration`; quality CI and isolated database tests passed. Awaiting review and merge. This is not an approval to enable live generation or apply migrations to the connected Supabase project.

## Request path

```text
Authenticated request
  -> validate conversation, prompt, origin and Idempotency-Key
  -> load the latest private conversation context
  -> hash conversation + current prompt
  -> reserve user/workspace usage and verify request fingerprint
  -> enforce provider/model-wide token budget
  -> persist the user prompt
  -> call Google Gemini
  -> atomically commit usage + assistant response
  -> return the persisted response
```

Endpoint:

`POST /api/app/intelligent/conversations/{conversationId}/messages`

Headers:
- `Content-Type: application/json`
- `Idempotency-Key: ` unique per user submission; retain the same value when retrying the same HTTP request.

Body:

```json
{ "prompt": "The user's message" }
```

## Fail-closed gates

A provider request is not made unless all of these conditions hold:

1. `NOVARA_INTELLIGENT_GENERATION_ENABLED=true`.
2. `GOOGLE_AI_API_KEY` and `GOOGLE_AI_MODEL` exist as server-side environment variables.
3. A valid user usage policy exists.
4. If the conversation is workspace-associated, a valid workspace policy exists.
5. An enabled provider/model-wide budget exists in `intelligent_provider_budgets`.
6. The service-role Supabase client is configured server-side.

No usage policy or provider budget rows are seeded by this change. Missing policies therefore deny generation. No API key, service-role key, or environment secret is committed.

## Quota and cost controls

- User and workspace request/token/concurrency limits are enforced by the existing atomic reservation function.
- The new provider/model-wide budget row adds an aggregate request ceiling, input/output token ceilings, and concurrency ceiling across all users and workspaces.
- The provider budget row is locked while a new reservation is checked, serializing new reservations for that provider/model and preventing concurrent oversubscription.
- Request fingerprints bind an idempotency key to the conversation and exact prompt. Reusing a key with different prompt content is rejected.
- Provider/model, requested output ceiling, and prompt size are bound to the reservation.
- The input-token reservation uses the UTF-8 byte count as a conservative tokenizer-independent upper bound rather than a characters-divided-by-four estimate. Actual provider metadata replaces the reservation when present; missing metadata falls back to the reserved input estimate and requested output ceiling.
- These are token/request ceilings, not a USD spend cap. A validated provider rate card, currency-based budget, and billing alerts remain required before production enablement.

## Failure semantics

| Condition | Reservation action | Retry behavior |
|---|---|---|
| Validation/auth failure before reservation | None | Correct request and retry |
| User message storage fails before provider call | Release; mark uncertain if release fails | New request only after checking status |
| Explicit provider 4xx rejection (except 408) | Release | A new request key is required |
| Timeout, network failure, 5xx, malformed/empty success | Mark reconciliation required | Never call provider again with the same key |
| Atomic finalization failure after provider success | Mark reconciliation required | Retry same key; committed result is replayed if DB commit actually succeeded |
| Successful finalization | Commit usage and assistant message atomically | Same key returns the persisted response |

An active or reconciliation-required reservation is never used to start a second provider request. A retry that finds an active reservation returns a pending response; a reconciliation-required reservation returns a conflict. There is no automatic provider retry. No operator-facing reconciliation workflow exists yet; reconciliation-required reservations remain held until a separately controlled recovery process resolves them. This is a release blocker for public usage.

## Data and security boundaries

- The route authenticates the session and relies on conversation/message RLS for private data access.
- The service-role client exists only on the server and is never returned to the browser.
- The request-fingerprint and provider-budget tables have RLS enabled and no direct grants to client roles or service_role; only the narrow SECURITY DEFINER reservation RPC can use them.
- The route checks the browser Origin when present, validates the idempotency header, bounds prompt/output size, and disables response caching.
- No provider diagnostics, raw database messages, prompt contents, or secrets are written to logs or returned in error payloads.
- The endpoint is Node.js-only because it uses the server-side Gemini adapter and cryptographic hashing.

## Google Gemini provider suitability — CRITICAL

The current [Gemini API Additional Terms of Service](https://ai.google.dev/gemini-api/terms), effective March 23, 2026, impose material restrictions:

- The API user must be at least 18, and the Services must not be used as part of an API Client directed towards or likely to be accessed by people under 18. Jay has stated an 18+ access requirement for NOVARA; this remains a product requirement to be confirmed by Fhave and enforced in the application, not merely stated in marketing copy.
- Google AI Studio and Gemini API are described as being for developers building for professional or business purposes, not consumer use. An 18+ audience does not remove this separate restriction. NOVARA's intended B2C positioning therefore still requires written Google clarification or a provider suitability decision before customer-facing use.
- For unpaid quota, Google may use prompts and responses to improve products and may have human reviewers process them. Sensitive, confidential, or personal information must not be submitted.
- When making API Clients available to users in the EEA, Switzerland, or UK, only Paid Services may be used. Gemini API access counts as Paid Services only through a Cloud project with an active billing account.

Implications for NOVARA:

- Do not use unpaid Gemini quota for customer traffic or real customer data.
- Adult-only internal testing with synthetic, non-sensitive data is the only proposed initial use, pending owner approval. The 18+ customer-access requirement is not yet implemented or verified.
- Jay has specified 18+ access, which addresses the intended age floor only if Fhave approves it and the product enforces it. A simple age checkbox must not be assumed to satisfy Google's "likely to be accessed" restriction. The separate professional/business-purpose versus consumer-use wording remains unresolved for NOVARA's B2C positioning.
- Paid quota improves data-use terms but does not remove the under-18 restriction.
- Obtain written Google clarification for the intended NOVARA audience and product boundary, or select a provider whose terms support NOVARA's intended B2C/Education audiences.
- Do not assume that changing to another Google AI product automatically removes equivalent age restrictions; review that product's own contract.

This is a provider-selection and product-eligibility blocker, not merely a configuration task. No live provider call is approved by this implementation.

## Not yet approved or verified

- No connected Supabase migration has been applied.
- No Gemini API request has been made by this implementation.
- No production or Vercel deployment has been performed.
- The Gemini API key being available does not establish that it is configured in the server environment.
- Google's current API terms and the connected Supabase project's ownership, billing, backups, and data terms still require owner review.
- Until those reviews are complete, use only adult internal testing with synthetic, non-sensitive data if/when the owner explicitly enables the API.
- No monetary spend cap or verified cost-per-request model exists yet.\n- No operator-facing workflow exists to reconcile ambiguous provider outcomes; this must be implemented before public usage.
