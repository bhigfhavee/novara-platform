# NOVARA Intelligent — conversation persistence foundation

**Status:** Implemented in a feature branch; pending review, CI, and owner approval before merge or database application.  
**Scope:** Private conversation and message persistence only. No generation endpoint is enabled.

## Wireframe — first conversation workspace

```text
DESKTOP
┌──────────────────────┬──────────────────────────────────────────────┐
│ NOVARA               │ NOVARA INTELLIGENT                            │
│                      │                                              │
│ WORKSPACE            │  Your work, organised.                       │
│  New conversation    │                                              │
│  Recent              │  ┌────────────────────────────────────────┐  │
│  ───────────────     │  │ Recent conversations                    │  │
│  (saved threads)     │  │                                        │  │
│                      │  │  Conversation title       Updated date  │  │
│                      │  │  Conversation title       Updated date  │  │
│                      │  └────────────────────────────────────────┘  │
│                      │                                              │
│                      │  [ New conversation ]                        │
│                      │                                              │
│                      │  AI generation unavailable until provider,   │
│                      │  privacy, quota and cost controls are ready. │
└──────────────────────┴──────────────────────────────────────────────┘

MOBILE
┌──────────────────────────────────┐
│ NOVARA / INTELLIGENT             │
│                                  │
│ Recent conversations             │
│ ┌──────────────────────────────┐ │
│ │ Conversation title           │ │
│ │ Updated date                 │ │
│ └──────────────────────────────┘ │
│                                  │
│ [ New conversation ]             │
│                                  │
│ Generation is not enabled yet.   │
└──────────────────────────────────┘
```

This is a structural wireframe, not a screenshot or implemented interface.

## Data model

- `intelligent_conversations`: owner, optional workspace association, title, timestamps.
- `intelligent_messages`: parent conversation, owner, user/assistant role, content, model and token-attribution fields.
- A composite foreign key ties each message's owner to the conversation owner.
- Conversations remain private to their creator even when associated with a shared workspace. Workspace membership is checked when an optional workspace association is created; later membership changes do not revoke the creator's private conversation ownership.
- Authenticated users may create only user-role messages. Assistant messages and provider usage metadata require a trusted server-side path; clients cannot insert model/token attribution columns. Messages cannot be updated through the authenticated API, but owners may delete them.
- Both tables have RLS enabled. Anonymous access is revoked.

## Security boundaries

- No service-role key or privileged server client is introduced.
- Ownership is checked by RLS, not by trusting a client-supplied user identifier.
- Workspace association is optional; if supplied, the current user must be a workspace member.
- A message cannot be attached to a conversation owned by a different user.
- Prompt and response content are bounded at 12,000 characters per message.
- The schema includes token and model attribution columns but does not claim metering is implemented. Authenticated insert grants exclude these columns, and RLS rejects assistant-role inserts; client-submitted usage cannot become trusted billing data.

## Not implemented in this increment

- Conversation UI, editing, deletion UX, message submission, or generation.
- Gemini API invocation or provider secret configuration.
- Durable quotas, rate limits, spend ceilings, idempotency, or cost calculations.
- Research retrieval, citations, attachments, streaming, or cross-product context.
- Retention/deletion policy or customer-facing privacy commitments.

## Release gates

**CRITICAL:** Before any generation endpoint is enabled, implement durable per-user and per-tenant quotas, rate limiting, spend ceilings, idempotency, and authorization tests. A serverless process-local counter is not sufficient.

**HIGH:** Confirm Supabase project ownership and environment; validate migration against a disposable database; verify backup/recovery; review Google data terms before sending prompts; define retention/deletion and abuse response.

**MEDIUM:** Add observability that excludes prompt content and secrets, and test provider cancellation and bounded retries.

## Decision record

This is an engineering implementation proposal consistent with the approved platform-first sequencing. It does not approve Google Gemini as the permanent provider, production use, paid requests, or customer-data processing. The migration must not be applied to the connected Supabase project until its NOVARA ownership and environment are confirmed by Bhigfhavee.


## Implementation update

The feature branch now also contains:
- An authenticated server action that creates a conversation for the verified session user.
- A recent-conversations list, with a create form shown only when the database tables are available.
- A standalone conversation route that reads only the current user's conversation and message history under RLS.
- A deliberate generation-disabled notice; there is no prompt submission form or provider call.
- A database trigger that updates conversation activity when a message is inserted.

The UI fails closed when the conversation tables are not present. It does not attempt to auto-apply migrations. The feature branch has not been merged and the connected Supabase database has not been modified.


## Provider usage metadata

The provider-neutral response contract now carries optional input, output, and total token counts. The Gemini adapter maps Google's reported usage metadata into this contract and omits invalid/missing counts. This is telemetry input only: it does not calculate monetary cost, enforce a quota, or enable generation. Monetary attribution still requires a versioned provider/model price schedule and durable server-side accounting.
