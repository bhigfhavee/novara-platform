# NOVARA Platform Architecture

**Status:** Initial proposal; implementation decisions remain subject to validation and owner approval.

## Product boundary

NOVARA Hub is the shared entry point for identity, account-level settings, application discovery, and shared platform capabilities. NOVARA Intelligent is the first intended commercial product. This repository should support shared capabilities without forcing every future product into a single tightly coupled feature module.

## Initial application shape

Start with a modular monolith. Keep clear module boundaries and explicit interfaces inside the application. Extract independently deployed services only when measured scaling, reliability, security, or team-ownership requirements justify the additional operational burden.

## Proposed stack

| Concern | Candidate | Validation required |
|---|---|---|
| Web application | Next.js | Confirm supported stable release and deployment model |
| Language | TypeScript | Strict type checking |
| Styling | Tailwind CSS | Confirm version compatibility with framework |
| UI primitives | shadcn/ui | Treat generated components as owned source, not a runtime dependency |
| Relational data | PostgreSQL | Confirm hosting, region, backup, restore, and migration strategy |
| Authentication | Supabase Auth | Validate session model and authorization integration |
| Validation | Zod | Share schemas at trust boundaries where appropriate |
| Unit/integration tests | Vitest | Validate framework integration |
| Browser tests | Playwright | Run critical user journeys in CI |
| Hosting | Vercel | Validate regions, data processing, limits, and cost |

This table is a candidate baseline, not a declaration that services have been provisioned or that the choices are final.

## Architectural constraints

- Authentication identifies a principal; it does not itself authorize access to a tenant resource.
- Enforce authorization on the server for every protected operation.
- Every tenant-owned record must have an explicit tenant boundary and access policy.
- Use database constraints and reviewed migrations to preserve data integrity.
- Keep AI provider integrations behind a server-side adapter. Do not expose provider keys to browsers.
- Attribute AI usage and cost to the relevant account, tenant, feature, and provider.
- Apply quotas, rate limits, abuse controls, and bounded request sizes before commercial usage.
- Avoid collecting personal data that is not required for a defined product purpose.
- Design observability without logging credentials, prompts containing sensitive data, or unnecessary personal information.

## Not in the first foundation milestone

- Microservices or service mesh.
- Kubernetes or custom orchestration.
- Multi-region active-active infrastructure.
- A complete billing implementation.
- Production AI provider integrations.
- A broad ecosystem of product applications.

These can be reconsidered when customer and operational evidence supports them.
