# NOVARA Integrated Social Ecosystem

**Status:** Owner-approved product direction; implementation scope pending technical discovery and a separately approved delivery plan.  
**Decision date:** 2026-12-15  
**Decision owner:** Bhigfhavee  
**Strategic / technical reviewer:** JAYJAYTGG  
**Product home:** NOVARA Hub  
**Commercial priority:** NOVARA Intelligent remains the first intended commercial launch.

## 1. Decision summary

NOVARA will develop social capabilities as an integrated layer of the NOVARA ecosystem, not as a separate social network with an independent identity system or standalone backend.

The shared social experience will be surfaced through NOVARA Hub and connected to products where it creates clear user value. It should help people discover, share, discuss, learn from and collaborate around useful work across NOVARA.

This approval establishes the product direction. It does **not** approve immediate schema changes, public launch, paid infrastructure, a delivery date, or a change to the NOVARA Intelligent launch priority.

## 2. Product thesis and differentiation

NOVARA should not attempt to win by copying a general-purpose attention-driven social network. The defensible hypothesis is that social participation becomes more useful when it is connected to the work users already do inside NOVARA.

Examples:
- Share a research brief or a selected finding from NOVARA Intelligent, with source provenance and explicit audience controls.
- Publish a portfolio item or selected creative output from Image Studio.
- Share a Drive item through an explicit, revocable sharing flow.
- Showcase a published website or project.
- Discuss learning resources or participate in an Education community.
- Participate in professional or organisation-based communities through NOVARA Business.

The social layer is a distribution, retention and collaboration capability for the ecosystem. It is not, initially, a separate revenue product or a reason to delay Intelligent.

## 3. Product principles

1. **Useful participation over attention extraction.** Do not optimise for compulsive scrolling, outrage, or raw time spent.
2. **Privacy by default.** Private account data, private workspaces and private files never become social content automatically.
3. **Explicit sharing.** Users choose the item, audience and permissions before publishing or creating a share link.
4. **One ecosystem identity.** Use the NOVARA account and a distinct public social profile; do not create a second authentication silo.
5. **Product-connected context.** Social features should connect to genuine NOVARA work rather than become disconnected feed filler.
6. **Safety is foundational.** Blocking, reporting, moderation, privacy controls and abuse prevention are release requirements, not later polish.
7. **Incremental delivery.** Start with a small, coherent social foundation and validate real participation before expanding.
8. **Accessible core participation.** Basic profile, follow, publish, community participation and safety controls should not require a paid subscription. Advanced organisation capabilities may be evaluated separately.

## 4. Capability model

### 4.1 Identity and profiles

Separate private account identity from public social identity.

Private account identity includes authentication credentials, email, billing and private account settings. Public social identity may include:
- Unique username and display name.
- Avatar, optional cover image and short biography.
- Interests, skills or areas of expertise, chosen by the user.
- Public posts and selected portfolio items.
- Public community memberships, only where the community and user permit disclosure.

Provide profile visibility controls (public, members-only or private) and separate controls for discoverability and interaction. Username changes, impersonation, account recovery and profile deletion require deliberate policies.

### 4.2 Publishing and feed

Initial post formats should be deliberately limited:
- Text / discussion.
- Question.
- Article or structured resource.
- Project or portfolio showcase.
- Announcement.
- Explicitly selected media attachment.

Audience choices should include public, NOVARA members, a selected community and a restricted audience where supported. A post must store its author, audience, lifecycle state and attachment references. Do not duplicate private files into public media storage.

Initial feed surfaces:
- **Following:** posts from followed profiles, with a chronological mode.
- **Communities:** posts from communities the user belongs to.
- **Discover:** a conservative, explainable set of public content and communities.

Begin with straightforward, bounded queries and recency/relevance rules. Do not introduce a complex recommendation model before sufficient high-quality interaction data and privacy controls exist. Users should be able to understand and adjust discovery inputs.

### 4.3 Social graph and interactions

Core graph actions:
- Follow and unfollow.
- Block and unblock.
- Mute and unmute.
- Community membership and membership requests.

Core interactions:
- A small reaction set such as Like, Helpful, Insightful and Celebrate.
- Comments and replies.
- Mentions with notification controls.
- Bookmarks.
- Explicit share actions.
- Report content, profiles and communities.

Blocking must affect visibility, discovery, interaction and messaging eligibility consistently. A frontend-only hide is not enforcement.

### 4.4 Communities

Support three visibility models:
- **Public:** discoverable and joinable, subject to community rules.
- **Restricted:** discoverable, with membership approval.
- **Private:** invite-only and not publicly browsable.

Community roles should initially be owner, administrator, moderator and member. Essential features include a description, rules, membership controls, announcements or pinned resources, discussion and reporting.

Community membership must never grant access to a private workspace, project or Drive file by implication. Product-level permissions remain independent and explicit.

### 4.5 Notifications

Initial notifications may cover follows, reactions, comments/replies, mentions, invitations, membership requests and community announcements. Provide user preferences and sensible batching.

Security and account notifications must remain separate from optional social notifications. Social notification preferences must not suppress essential security alerts.

### 4.6 Search and discovery

Search may cover people, communities, public posts, topics and public portfolio items. Every query, result count, snippet, autocomplete result and recommendation must respect the same visibility and block rules as direct retrieval. Private content must not leak through search indexes, snippets, caches or analytics.

### 4.7 Deferred capabilities

Do not include these in the first social delivery slice:
- Direct messages and group chats.
- Voice/video calls or live streaming.
- Complex realtime presence.
- Creator monetisation, paid communities or tipping.
- Sophisticated personalised ranking.
- Public social APIs or third-party app integrations.

These require separate demand, safety, operational and unit-economic validation.

## 5. UX and information architecture

Proposed standalone routes (subject to route audit and navigation design):
- `/app/social` — social overview / feed.
- `/app/social/following` — followed profiles.
- `/app/social/discover` — people, communities and public content.
- `/app/social/communities` — joined and discoverable communities.
- `/app/social/notifications` — social notifications.
- `/app/social/saved` — bookmarks.
- `/app/social/profile` — current user's profile and profile settings.
- `/profile/[username]` — public profile.
- `/app/social/communities/[communitySlug]` — community home.

These are proposed route names, not claims that the routes already exist. Keep routes standalone; do not use hash-based rendering for page identity.

Desktop layout should use the established NOVARA Editorial × Architectural design direction: clear hierarchy, restrained surfaces, purposeful whitespace and content-first composition. A practical layout is primary Hub navigation, central feed/content and a contextual discovery column that can collapse. Mobile should have a bespoke compact navigation and a full-screen composer. Gestures must never be the only way to access actions.

Composer requirements:
- Clear audience selector visible before publish.
- Preview of the exact shared item and its destination.
- Attachment permission and visibility summary.
- Draft and failure states.
- Confirmation when sharing a resource with materially broader visibility than its source.

## 6. Cross-product integration boundaries

- **Intelligent:** share a selected research artifact, answer or finding; preserve source references and attribution where appropriate. Never publish a conversation or project wholesale by default.
- **Drive:** create a separately authorised share reference with revocation and expiry controls where supported. Social membership does not grant file access.
- **Image Studio / Video Studio:** publish selected exports only after explicit user action; apply media validation and moderation.
- **Website Studio:** allow public website or portfolio links; do not expose drafts or private deployment metadata.
- **Education:** enable learning communities and resource discussion while preserving institutional and learner privacy.
- **Business:** support organisation profiles and professional communities with explicit organisation roles and tenant boundaries.
- **Market:** future seller/creator discovery may connect to public profiles, but transaction, seller verification and dispute workflows remain separate.

Integrations should use stable resource references and server-side permission checks, not copy sensitive source data into social tables.

## 7. Technical architecture direction

Implement social as a bounded domain within the existing modular application and PostgreSQL/Supabase architecture, subject to audit. Do not create a separate social microservice or authentication system at this stage.

Logical modules:
- Social identity and profile.
- Graph and relationship controls.
- Publishing and attachments.
- Feed and discovery.
- Communities and memberships.
- Interactions.
- Notifications.
- Reporting and moderation.
- Messaging (deferred).

Potential relational entities include profiles, follows, blocks, mutes, posts, post attachments, comments, reactions, bookmarks, communities, memberships, reports, moderation actions and notifications. These names are conceptual; the schema, indexes, constraints, event model and deletion semantics require a separate reviewed design.

Security requirements:
- Row Level Security on every exposed table, with policies tested for anonymous, authenticated, author, follower, blocked user, community member, moderator and unrelated user cases.
- Server-side authorization for privileged operations and cross-product resource access.
- Least-privilege grants; no service-role key in the browser.
- Explicit visibility predicates reused consistently across feed, search, notifications and profile views.
- Private media in non-public storage with short-lived signed access where appropriate.
- Upload size/type limits, content validation, malware scanning where feasible and abuse controls.
- Rate limits and anti-automation controls for follows, comments, mentions, uploads and reports.
- Audit trail for moderation and sensitive administrative actions.
- Defined retention, export and deletion workflows.
- Cross-tenant and cross-user negative tests before any external beta.

Avoid relying on client-side filtering for privacy. Treat user-generated content, media metadata, URLs and imported content as untrusted input.

## 8. Moderation and trust operations

A public social surface creates a continuing operational obligation. Before public access, implement:
1. Report flows for profiles, posts, comments and communities.
2. A moderation queue with categories, severity, evidence and status.
3. Moderator roles with least privilege and audit logs.
4. Actions such as content removal, warning, temporary restriction and account restriction.
5. Appeal and review paths for consequential actions.
6. Repeat-abuse handling and escalation.
7. User-facing block/mute controls and enforcement across all surfaces.
8. Clear community rules and published enforcement standards.

Automated detection may prioritise or assist review; it should not be the sole decision-maker for consequential account penalties without validated safeguards and an appeal path. Establish a realistic human moderation and support model before scaling.

## 9. Commercial model and operating costs

Initial role: acquisition, activation, retention and cross-product discovery. Do not forecast social revenue as a standalone business line.

Potential later commercial value may come from organisation administration, advanced community management, analytics, branding and team collaboration. These are hypotheses, not approved plan entitlements or prices. Basic safety and privacy must not be paywalled.

Cost drivers include database reads/writes, feed fan-out, search, media storage, bandwidth/egress, realtime delivery, moderation tooling, human review and customer support. Keep initial media limits conservative; defer video-heavy and realtime features. Meter usage and monitor cost per active contributor and per community.

The commercial case must be revisited using observed activation, meaningful contribution, retention, support load and variable costs. Avoid optimising raw session time or post volume.

## 10. Delivery sequence and release gates

**Stage A — Discovery and design**
- Audit repository routes, navigation, Supabase schema, policies, storage, auth and existing account model.
- Confirm the Supabase project's ownership/governance, region, backups, plan and data-processing terms.
- Write detailed user stories, acceptance criteria, threat model and data lifecycle.
- Prototype feed, profile and community UX.
- No social schema migration in this stage.

**Stage B — Private foundation**
- Profile and visibility controls.
- Follow/block/mute.
- Basic text posts and chronological Following feed.
- Community creation/membership and minimal moderation.
- Report queue, notification basics and audit events.
- RLS, server-side authorization and cross-user negative tests.
- Limited invited cohort only.

**Stage C — Product-connected sharing**
- Explicit sharing of selected Intelligent artifacts and approved public product resources.
- Attachment permission checks and revocation.
- Discover feed and basic search after privacy tests pass.

**Stage D — Expansion**
- Improve community administration, notifications, discovery and organisation use based on evidence.
- Reassess messaging only after a separate cost, safety and demand review.

Release gates:
- No unresolved Critical privacy or authorization finding.
- Block and visibility rules pass tests across every retrieval surface.
- Moderation queue, reporting, appeals and accountable operators exist before public access.
- Backups, retention and deletion are verified.
- Rate limits, abuse monitoring and cost attribution are operational.
- Private beta demonstrates meaningful participation and manageable support burden.
- Bhigfhavee approves each material release progression.

Social work must not displace the committed critical path for NOVARA Intelligent.

## 11. Red-team review

**Verdict: CONDITIONAL PASS for product discovery and architecture design. Not an implementation or public-launch authorization.**

| Severity | Finding | Required mitigation |
|---|---|---|
| HIGH | Social scope can expand into a second major product and delay Intelligent. | Time-box discovery; ship only a narrow private foundation after Intelligent milestones are protected. |
| HIGH | A privacy defect could expose private posts, files, projects or identity data. | RLS plus server-side checks, unified visibility predicates and adversarial negative tests. |
| HIGH | Moderation, appeals and user support create permanent operating costs. | Define staffing, escalation and service expectations before public access. |
| HIGH | A cold-start feed may be empty and reduce product credibility. | Seed genuine communities and resources with invited participants; never fabricate engagement. |
| MEDIUM | A generic feed is not differentiated from established social platforms. | Prioritise product-connected sharing and useful communities rather than broad social feature parity. |
| MEDIUM | Feed fan-out, media delivery and realtime can create unbounded costs. | Start with bounded queries and conservative media limits; meter storage, egress and activity. |
| MEDIUM | Cross-product resource sharing can create permission confusion. | Use resource references, explicit audience confirmation, revocation and independent product authorization. |
| MEDIUM | Recommendation systems can amplify low-quality or harmful content. | Start chronological/simple; make ranking explainable and adjustable. |
| LOW | Too many post formats and reactions can complicate early UX. | Keep the initial content and interaction vocabulary small. |

**Strongest argument against proceeding:** NOVARA has not yet demonstrated repeatable customer value in its first commercial product. Building social infrastructure now could consume engineering and moderation capacity before there is a user base or product-market evidence.

**Response:** retain the approved integrated direction, but sequence implementation behind the Intelligent launch-critical work and validate the social foundation with a small invited cohort.

## 12. Open decisions before implementation

- Exact MVP cohort and initial community use cases.
- Final route and navigation placement after current UX audit.
- Username reservation, change and recovery policy.
- Profile visibility defaults and public indexing policy.
- Post retention, edit/delete semantics and moderation evidence retention.
- Community ownership transfer and moderator appointment rules.
- Media storage provider, scanning approach and cost ceiling.
- Moderation staffing, response targets and appeals process.
- Search provider and indexing strategy.
- Jurisdiction-specific content, privacy and safety obligations.

## 13. Change control

This document records the owner-approved integrated social direction. It does not silently settle the open decisions above. Any material change to scope, launch sequence, privacy model, commercial entitlements or architecture must be recorded as a new or superseding decision with owner approval.

Implementation status must be evidenced independently through repository changes, reviewed migrations, test results and environment verification.
