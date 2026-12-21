# ADR 0002: Integrated Social Ecosystem

- **Status:** Approved by Bhigfhavee (owner); implementation scope pending technical discovery and a separate delivery plan.
- **Decision date:** 2026-12-15
- **Decision owner:** Bhigfhavee
- **Strategic / technical reviewer:** JAYJAYTGG
- **Related specification:** [NOVARA Integrated Social Ecosystem](../product/0002-integrated-social-ecosystem.md)

## Context

NOVARA requires a deliberate social direction that complements its connected product ecosystem without turning NOVARA Hub into an oversized standalone product or delaying NOVARA Intelligent, the first intended commercial launch.

The social capability should create utility around work performed in NOVARA products: sharing selected research, showcasing creative work, discussing learning resources and participating in professional or interest-based communities. A generic attention-driven feed is not a sufficient product thesis.

## Decision

Adopt an **integrated social ecosystem** as the approved product direction.

1. Social capabilities belong within NOVARA Hub as a shared product domain.
2. Social uses the existing NOVARA identity/account foundation; it does not create an independent authentication silo.
3. Public social identity is distinct from private account, billing, workspace and file data.
4. The product direction includes profiles, publishing, following, discovery, communities, interactions, notifications, search and foundational moderation/safety.
5. Direct messaging, realtime presence, voice/video, creator monetisation and sophisticated recommendation systems are deferred.
6. Core social participation and safety controls are intended to be accessible without a paid subscription.
7. Cross-product sharing must be explicit, permission-checked and revocable where applicable.
8. NOVARA Intelligent remains the first commercial launch priority. Social implementation must not displace its critical path.

## Architecture direction

Use bounded modules within the existing modular application and relational data platform, subject to repository and infrastructure validation. Do not introduce a separate social microservice, database or authentication system at this stage.

Candidate logical modules:
- Profile and social identity.
- Social graph (follow, block, mute).
- Publishing and attachments.
- Feed and discovery.
- Communities and memberships.
- Interactions.
- Notifications.
- Reporting and moderation.

The detailed schema is not approved by this ADR. Any migration requires a separate reviewed design covering keys, constraints, indexes, RLS policies, grants, storage access, deletion semantics, auditability and negative tests.

## Alternatives considered

- **Standalone social product:** rejected for the initial direction because it duplicates identity, fragments the ecosystem and creates a separate acquisition and operations burden.
- **External social integrations only:** insufficient because it does not provide an integrated experience across NOVARA products.
- **Broad social feature parity at launch:** rejected because messaging, livestreaming, creator monetisation and complex ranking create material cost and moderation obligations before demand is established.
- **Defer social indefinitely:** rejected as the product direction because integrated discovery and sharing may create ecosystem value; implementation remains staged and evidence-gated.

## Consequences

### Positive
- One shared identity and relationship model can support multiple NOVARA products.
- Public content and communities may improve discovery, retention and cross-product adoption.
- Product-connected sharing offers a more defensible hypothesis than a generic feed.

### Negative / risks
- Social functionality introduces privacy, abuse, moderation, appeals and support obligations.
- Feed, search and media delivery create variable infrastructure costs.
- Cold-start risk may produce an empty or low-quality experience.
- Scope can compete with NOVARA Intelligent engineering capacity.

### Required controls
- Enforce privacy in database policies and server-side authorization; frontend hiding is not security.
- Apply block and visibility rules consistently to feeds, search, notifications and profile views.
- Establish reporting, moderation, appeals and accountable operators before public access.
- Begin with bounded queries and conservative media limits; meter cost.
- Use invited cohorts and genuine community seeding rather than fabricated engagement.
- Reassess scope against customer value, retention and support cost.

## Approval boundary

This ADR records product-direction approval. It does **not** authorize:
- Immediate schema changes or hosted database migrations.
- Paid infrastructure provisioning or material new spend.
- Public release, a launch date or public access.
- Changes to NOVARA Intelligent launch priority.
- Final subscription entitlements, pricing or monetisation.

Those actions require their own scope, risk review and applicable approval.

## Revisit triggers

Revisit this ADR if:
- Repository or infrastructure discovery shows the shared identity model cannot support the required privacy boundaries.
- Customer discovery does not validate product-connected social use cases.
- Moderation or operating costs are not supportable.
- Social delivery materially threatens the Intelligent launch.
- Owner-approved product or commercial direction changes.
