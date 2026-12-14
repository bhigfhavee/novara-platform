# ADR 0001: Engineering Foundation

- **Status:** Proposed baseline; pending owner approval and technical validation.
- **Date:** 2026-12-15
- **Decision owners:** NOVARA ownership retains final approval for major architecture and product decisions.

## Context

The repository needs a maintainable engineering baseline before product implementation. The first commercial product is intended to be NOVARA Intelligent, supported by the shared capabilities of NOVARA Hub.

## Proposed decision

Adopt a TypeScript-based Next.js application and a PostgreSQL-backed data layer, with the candidate supporting tools recorded in [the architecture overview](../architecture/overview.md). Begin as a modular monolith and enforce server-side authorization and tenant isolation from the first protected feature.

## Why

- A single deployable application reduces initial operational overhead.
- TypeScript provides a common type system across UI and server code.
- PostgreSQL provides relational integrity and mature transaction semantics.
- Clear module boundaries preserve the option to extract services later without paying that cost prematurely.

## Alternatives considered

- **Microservices from day one:** rejected for the initial stage because independent deployment, service discovery, distributed tracing, and data consistency add cost before there is evidence they are needed.
- **Separate repositories for each product:** deferred because shared identity, account, entitlement, and usage capabilities have not yet been implemented or stabilized.

## Risks and mitigations

- **Framework/provider coupling:** keep external integrations behind narrow server-side adapters.
- **Tenant isolation defects:** use explicit tenant ownership, server-side authorization, database constraints/policies where appropriate, and negative tests.
- **Vendor cost or regional limitations:** validate deployment regions, quotas, backup/restore, data processing terms, and pricing before production selection.
- **Premature standardization:** revisit the stack after a minimal vertical slice and deployment proof.

## Consequences

This ADR does not authorize provisioning paid services, storing customer data, launching production infrastructure, or implementing billing. Those require separate review and approval. Revisit this ADR if technical validation reveals material incompatibilities.
