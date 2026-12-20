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
  -> call OpenAI Responses API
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
2. `OPENAI_API_KEY` and `OPENAI_MODEL` exist as server-side environment variables.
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
- The endpoint is Node.js-only because it uses the server-side OpenAI Responses API adapter and cryptographic hashing.

## Provider suitability and approved audience — CRITICAL

**Owner-approved policy:** NOVARA retains its intended broad audience. The provider must be selected to support that audience; the product must not be narrowed to 18+ merely to accommodate a provider. This owner decision supersedes the earlier 18+ suggestion recorded by a development participant.

The previously reviewed Gemini API terms at [Google AI Studio / Gemini API Terms](https://ai.google.dev/gemini-api/terms) create two material suitability concerns:

- The terms impose an 18+ API-user requirement and prohibit API Clients directed towards or likely to be accessed by people under 18. That is incompatible with NOVARA's approved broad audience unless Google provides written clarification establishing a compliant product boundary.
- The terms describe the services as intended for developers building for professional or business purposes, not consumer use. NOVARA's B2C direction therefore also requires written clarification or a different provider.

Additional data-use and regional considerations:

- Unpaid quota may permit Google to use prompts and responses to improve products and may involve human review. Do not submit sensitive, confidential, or personal information under unpaid terms.
- API Clients available to users in the EEA, Switzerland, or UK must use Paid Services; paid quota does not remove the age or consumer-use restrictions.

Decision and implementation consequence:

- Do not launch Gemini as NOVARA's customer-facing provider under the current unresolved terms.
- Do not add an 18+ gate to NOVARA to work around provider restrictions.
- Select and validate a provider whose contractual terms support NOVARA's approved broad B2C/B2B and Education audience, including age eligibility, data handling, regional availability, and commercial use.
- The Gemini adapter remains isolated and is not approved for production. The route uses the server-side OpenAI Responses API adapter behind the provider-neutral contract. OpenAI is the initial production-provider candidate, not yet a fully approved launch configuration: NOVARA must still validate applicable age-related obligations, privacy/data-processing terms, regional availability, model suitability, moderation/safety controls, and commercial pricing before enabling customer traffic.
- No live provider call is approved by this implementation. The route remains disabled unless `NOVARA_INTELLIGENT_GENERATION_ENABLED=true` is set.

This is a provider-selection and product-eligibility blocker, not a configuration task.

## Not yet approved or verified

- No connected Supabase migration has been applied.
- No live OpenAI API request has been made by this implementation.
- No production or Vercel deployment has been performed.
- The Vercel environment audit found a `GEMINI_API_KEY` entry with no usable configured value; the code currently expects `OPENAI_API_KEY` and `OPENAI_MODEL`. No verified provider credentials are configured for this route.
- The connected Supabase project has not received this PR's migration; its migration history currently contains only the three earlier foundation migrations.
- The connected Vercel project has an active deployment, but its project metadata reports `live: false`; this is not evidence that NOVARA is publicly launched.
- Do not enable Gemini for customer traffic until the provider suitability blocker is resolved. Do not add an 18+ restriction to NOVARA to accommodate Gemini.
- No monetary spend cap or verified cost-per-request model exists yet.
- No operator-facing workflow exists to reconcile ambiguous provider outcomes; this must be implemented before public usage.


## Final audit corrections — 19 December 2026
- Corrected response finalization to pass the selected provider ID from the request through to the usage ledger. This prevents OpenAI usage from being recorded under the legacy Gemini provider identifier.
- Corrected workspace creation using a narrowly scoped SECURITY DEFINER RPC. It checks `auth.uid()`, validates the workspace name, creates the workspace and initial owner membership in one transaction, and grants EXECUTE only to `authenticated`. Supabase's security advisor flags authenticated SECURITY DEFINER RPCs as a warning; this function is intentional and must remain narrowly scoped and reviewed.
- The five Intelligent internal ledger tables with RLS enabled but no policies are intentionally inaccessible to browser roles; trusted server-side service-role RPCs own usage-ledger operations. Confirm browser roles have no direct table grants.
- Leaked-password protection remains disabled in Supabase Auth and must be enabled before public launch.
- Automated CI and isolated pgTAP checks are running against the latest pull-request commit; their final results must be recorded before merge.


## Optional no-charge inference candidate — Cloudflare Workers AI

A provider-neutral Cloudflare Workers AI adapter is available behind `NOVARA_AI_PROVIDER=cloudflare-workers-ai`. It uses the account-scoped Workers AI REST API and defaults to `@cf/meta/llama-3.3-70b-instruct-fp8-fast`. Required server-only settings are `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`; `CLOUDFLARE_AI_MODEL` may override the default.

Cloudflare currently documents a 10,000-Neuron daily free allocation on Workers Free; when the free allocation is exceeded, requests fail unless the account is on a paid plan. This is not an unlimited or guaranteed service. Before enabling this provider for NOVARA customers, verify the current Cloudflare account terms, account age eligibility, the selected third-party model licence and acceptable-use terms, regional availability, and the applicable age/safety requirements for NOVARA's broad audience. The adapter is implemented, not approved for live customer traffic.

The conversation page now evaluates provider readiness using the selected provider's actual environment variables rather than stale Gemini-only variable names. This is a UI readiness check only; the API route still enforces generation enablement, credentials, Supabase service-role access, and database usage policies.
