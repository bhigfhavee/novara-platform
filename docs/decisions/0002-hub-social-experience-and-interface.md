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
