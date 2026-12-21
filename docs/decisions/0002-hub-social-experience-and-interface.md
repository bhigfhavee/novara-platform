# 0002 — Hub social experience and interface revamp

Date: 2026-12-20
Status: approved by JAYJAYTGG under delegated development authority; implementation incremental.

## Decisions

- Preserve the existing light/dark theme and authentication, AI and usage controls.
- Simplify customer-facing copy; retain material availability and safety notices.
- Keep AI independently navigable; no workspace required for ordinary chat.
- Reorient workspaces toward optional projects and cross-application collaboration. Preserve existing data.
- Introduce a platform-wide social layer: profiles, unique usernames, connections, controlled sharing, discovery, messaging and communities. Deliver incrementally, not all at once.
- NOVARA Welcome: optional onboarding, clearly labelled first-party accounts, real launch content and genuine founding members. No fake engagement.
- AI naming remains pending Fhave's approval. Live web search is assigned to Fhave with hands-on integration assistance.

## Release gates

No social release without server-side authorization, tenant isolation, privacy settings, blocking/reporting, abuse controls and moderation. No production deployment without appropriate approval. Test mobile, desktop, keyboard access, auth, usage limits and error recovery.

## Progress

First copy/navigation changes committed in b418f46. Compact composer and presentation changes are under review. Social functionality is not yet implemented. No change to final commercial pricing or reserve assumptions.

## Social profile implementation — 2026-12-20

- Private-by-default, explicit opt-in profile creation. Separate from account authentication metadata; no email copied into social profiles.
- Lowercase ASCII handles, database unique constraint, official names and NOVARA prefix reserved. Initial usernames are immutable; deletion releases the handle. Display name is untrusted and never establishes official status.
- Initial authorization is owner-only for create/read/update/delete. No anonymous reads, no public discovery, no user-generated official badges. No automatic social enrollment.
- Deployment feature flag NOVARA_SOCIAL_PROFILES_ENABLED must remain off until the migration and RLS tests pass on a dedicated test environment. The CLI-generated migration is now committed as supabase/migrations/20261220205437_social_profiles.sql, not applied to the live project. The first isolated run applied the migration and passed 17 of 20 checks; three tests aborted due to invalid nested SQL syntax. Corrected tests and a full database regression run are required.
- Release blockers: moderation, reporting, bidirectional blocking, handle abuse/rate limits, account lifecycle and public discovery policies. Following and posts deliberately deferred until these controls are implemented. No claim of production readiness.

## Intelligent conversation refinements — 2026-12-20

- Rename only the authenticated user's own chat. Copy response text locally, without provider calls. Show the newest 100 messages in chronological order; older history is retained and requires pagination in a later change.
- Use the first successfully stored prompt as a deterministic title for default-titled conversations. No additional AI calls. Title updates are best-effort and must not change generation or usage outcomes.
- Do not add a permanent delete control until deletion during generation and accounting reconciliation are reviewed. Regeneration and streaming remain separate changes requiring usage/idempotency review.

## Integration and conversation history — 2026-12-21

- develop created from verified commit 416b306. CI and isolated database regression checks passed at bc78328 and 568cd0c.
- History now uses conversation-scoped UUID cursors resolved through the user's RLS-bound client, ordered by created_at and id, with 50 messages per page. Historical pages omit the composer; the latest page retains it. No additional AI calls or hosted migration.
- Route-level authorization tests added at 24e7d73; validation pending at time of recording. The tests use mocked database responses and supplement, not replace, database RLS tests and authenticated preview testing.
- Original social strategy records and proposed zero-spend policy preserved verbatim. Their historical approval labels are not overwritten. The 20 December revamp record captures subsequent decisions.
