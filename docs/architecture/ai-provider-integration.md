# NOVARA Intelligent — AI provider integration

**Status:** Proposed implementation foundation; owner decisions and live integration pending.  
**Last updated:** 2026-12-15

## Current implementation

The repository contains a server-side Google Gemini text-generation adapter at `src/lib/ai/google-gemini.ts`.

It:
- Reads `GOOGLE_AI_API_KEY` and `GOOGLE_AI_MODEL` only from server environment variables.
- Sends requests to Google's Generative Language API using the `x-goog-api-key` request header.
- Validates prompt length and output-token bounds.
- Applies a 30-second request timeout.
- Normalises provider failures into typed errors without returning raw provider diagnostics.
- Does not log prompts, generated content, or credentials.

The adapter is deliberately a low-level provider boundary. It is not yet called by a route, server action, or user interface. No Google API key has been configured and no live provider request has been made.

## Proposed request path

```text
NOVARA Hub
  |
  +-- NOVARA Intelligent UI
        |
        +-- Authenticated application service
              |
              +-- Identity and tenant context
              +-- Input validation and safety policy
              +-- Quota, rate limit, and cost attribution
              +-- Conversation persistence
              |
              +-- Provider abstraction
                    |
                    +-- Google Gemini adapter (implemented foundation)
                    +-- Additional providers (future, not committed)
```

The application service must own product policy. The provider adapter must not make subscription, tenant, entitlement, or billing decisions.

## Owner inputs required

Before live integration:
1. Google AI API key, supplied through an approved secret-management channel.
2. Approved Gemini model identifier and supported region.
3. Confirmation of Google's applicable data processing, retention, and privacy terms for NOVARA's intended customer data.
4. Owner approval for enabling paid provider requests in the development environment.

Do not commit credentials or paste them into source files, issues, pull requests, or chat transcripts. Configure them as server-side environment secrets.

## Release gates before exposing generation to users

**CRITICAL**
- Enforce per-user and per-tenant quotas and rate limits in a shared, durable system. Do not rely on process memory in serverless deployments.
- Attribute input/output token usage and provider cost to the authenticated user, tenant, model, and request.
- Prevent unauthenticated access and verify tenant ownership server-side.
- Establish abuse controls, request-size limits, and spend ceilings.
- Fail closed when configuration or entitlement checks are unavailable.

**HIGH**
- Review privacy and data-processing terms before sending customer prompts to Google.
- Define retention, deletion, and conversation-history policies.
- Define model fallback, provider outage, and error-handling policy.
- Verify model availability, pricing, context limits, and regional availability at implementation time.

**MEDIUM**
- Add streaming only after cancellation, timeout, and partial-response semantics are designed.
- Add bounded retries with backoff only for retryable failures; avoid duplicate paid generation.
- Add operational metrics that exclude prompt content and secrets.

## Deliberate non-goals for this increment

- No public or authenticated generation endpoint.
- No chat UI or conversation database.
- No Supabase or Vercel configuration changes.
- No billing, subscription entitlements, quotas, or usage-metering implementation.
- No assumption that Gemini is the only provider NOVARA will ever support.

## Architecture recommendation

Keep Google Gemini as the first provider implementation, behind a NOVARA-owned provider interface. The application service should depend on that interface rather than Google-specific request or response shapes. This preserves the ability to evaluate another provider later without rewriting the product's conversation, policy, and metering layers.

This is an engineering recommendation, not an owner-approved permanent provider decision.
