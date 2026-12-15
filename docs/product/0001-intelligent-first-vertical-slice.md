# NOVARA Intelligent — Proposed First Vertical Slice

- **Status:** PROPOSED — not owner-approved; not implementation authorization.
- **Date:** 2026-12-15
- **Related source:** NOVARA Product Ecosystem & Intelligent Product Brief (v1.0, 2026-12-14); Master Roadmap, Release Gates & Metrics (v1.0).
- **Decision owner:** Bhigfhavee retains final approval of product scope and release decisions.
- **Prepared by:** Engineering/technical advisory.

## 1. Purpose

Define the smallest coherent NOVARA Intelligent workflow that can be validated before backend services or paid infrastructure are selected.

The product brief positions Intelligent as an intelligent workspace built around conversations, research, documents, image understanding and persistent projects. It does not yet select a validated primary customer segment or job-to-be-done. This proposal therefore describes a testable product hypothesis, not an established market requirement.

## 2. Proposed hypothesis

**Hypothesis:** A user gets more durable value from an assistant when conversations are organised into named projects and can be resumed with their history, rather than treated as disposable, isolated chats.

**Candidate user story (not a chosen target segment):**

> As an individual doing ongoing knowledge work, I want to create a project, ask the assistant questions within it, and return later to the same conversation so that related work stays organised and its context is not lost.

This is a deliberately narrow test of the Projects/Workspace + Assistant combination. It does not prove differentiation or willingness to pay.

## 3. Proposed slice boundary

### Included in the first end-to-end slice

1. An authenticated individual can create, rename, list and archive a project.
2. A user can create a text conversation inside a project.
3. A user can send a text message and receive one assistant response from one selected AI provider.
4. User and assistant messages are persisted and displayed in chronological order.
5. A user can leave and reopen a conversation and see its saved history.
6. The server records usage metadata sufficient to attribute provider, model, token usage, estimated provider cost and request outcome to the relevant account and feature.
7. The interface exposes loading, empty, validation, provider-timeout, rate-limit and retryable-error states.

### Explicitly excluded

- Web research, browsing, citations or claims of source verification.
- File uploads, document parsing, image understanding or image generation.
- Voice, video, real-time collaboration or team workspaces.
- Multiple AI providers, user-selectable models or agent/tool execution.
- Billing, subscriptions, plan catalogues and payment processing.
- Cross-product integrations with Drive or other planned NOVARA products.
- Enterprise administration, organisation roles and complex sharing.
- Mobile-native applications.

These exclusions are intentional. Add them only after evidence and separate acceptance criteria justify the scope.

## 4. Customer validation required before implementation

The initial audience remains unresolved. Do not silently declare students, professionals, creators or businesses the approved primary segment.

Before committing to a product build, validate:
- Which audience experiences the strongest recurring problem with organising AI-assisted work.
- What they currently use (general chat tools, notes, project tools, document tools, or combinations).
- Whether project-scoped conversations solve a frequent and costly problem.
- Whether users return to projects and conversations over time.
- Which information users expect to persist and what they expect to delete.
- Whether the workflow is valuable enough to motivate repeat use or payment.

Use interviews and a clickable or manually operated prototype. Record evidence, disconfirming feedback and the selected initial segment. Do not treat positive reactions alone as product-market validation.

## 5. Functional acceptance criteria

The slice is acceptable only when all applicable criteria pass:

### Project lifecycle
- An authenticated user can create a project with a validated name.
- The user can list and reopen only projects they are authorised to access.
- Rename and archive operations are persisted and reflected after reload.
- Empty, duplicate-name, invalid-input and service-failure states are handled explicitly.

### Conversation lifecycle
- A conversation is always associated with one project and an authorised owner/account boundary.
- A user can create, list and reopen conversations in an authorised project.
- Message ordering is deterministic and stable after reload.
- Empty or oversized messages are rejected server-side.
- A successful assistant response is persisted exactly once for the accepted request.
- Provider failure does not create a fabricated assistant response or silently lose the user's submitted message.
- Retrying a request cannot accidentally create duplicate assistant work or unbounded duplicate provider charges; define and test idempotency semantics.

### Assistant request
- Provider credentials remain server-side.
- The selected provider/model is explicit in server configuration, not trusted from arbitrary client input.
- Provider timeouts, rate limits, malformed responses and upstream errors map to safe user-visible states.
- Input/output limits and per-account rate/concurrency controls are enforced server-side.
- No tool execution or external side effects are enabled in this slice.

### Usage and cost controls
- Record provider, model, request identifier, input/output token counts where available, estimated cost, outcome and timestamps.
- Attribute usage to the authenticated account and feature; include project/conversation identifiers only where needed for internal attribution.
- Enforce configurable request budgets and quotas before provider calls.
- Do not promise unlimited usage. Exact quota values and plan allowances remain commercial decisions and are not set here.
- Never log API keys, authentication tokens or full message content by default.

## 6. Security, privacy and data boundaries

These are release-blocking requirements, not optional enhancements:

- Authentication establishes identity; every project, conversation and message read/write must also perform server-side authorization.
- A user must not be able to access another user's records by changing IDs, URLs, request bodies or pagination cursors.
- Add negative authorization tests for list, read, create, update, archive and message operations.
- Enforce ownership/tenant boundaries in the data model and, where selected database technology supports it, defence-in-depth database policies/constraints.
- Validate and bound all untrusted input on the server.
- Apply rate limits, abuse controls and provider spend ceilings.
- Keep provider secrets in server-side secret management.
- Define data retention, export and deletion behaviour before accepting real customer data.
- Document what is sent to the AI provider, applicable provider retention/training terms, and user disclosures before release.
- Do not use real customer data in tests or development fixtures.

The authentication provider, database host, region, data retention period and legal terms are unresolved. This document does not approve a vendor or authorise provisioning.

## 7. Proposed domain concepts (technology-neutral)

| Concept | Responsibility | Important constraints |
|---|---|---|
| Account / principal | Authenticated user identity | Identity is not authorization |
| Project | Organises related work | Must have an explicit owner/account boundary |
| Conversation | Persistent assistant thread within a project | Must belong to an authorised project |
| Message | User or assistant content in a conversation | Role, order, timestamps and request linkage are validated |
| Assistant request | Tracks one provider interaction | Idempotency, status and bounded retry semantics |
| Usage event | Records consumption and cost attribution | Append-oriented auditability; avoid message-body logging |

This is a conceptual model only. It is not a database schema or migration plan.

## 8. Operational and quality requirements

Before private beta:
- Automated unit tests for domain rules and request validation.
- Integration tests for persistence and provider adapter behaviour.
- Negative tests proving account/tenant isolation.
- End-to-end tests for create project → create conversation → send message → leave → reopen.
- Provider contract tests with deterministic mocks; no paid API call in routine CI.
- Observability for latency, error rate, provider failure, request outcome and cost per successful response.
- Redaction rules for logs and traces.
- Backup/restore and deletion behaviour tested against the chosen data platform.
- Feature flags or controlled rollout for the first external cohort.

Exact latency, availability, quality, retention and commercial thresholds must be established from user expectations and the business case. They are not invented in this proposal.

## 9. Dependencies and decisions required

Before implementation begins, the owner and technical reviewers must resolve:
1. Initial customer segment and validated job-to-be-done.
2. Approval or revision of this slice and its exclusions.
3. Approval of the proposed architecture ADR or a revised architecture.
4. Authentication and account boundary model.
5. Database and hosting/provider choices, including region, backup and restore.
6. Initial AI provider/model, data-processing terms and cost model.
7. Data retention, export and deletion policy.
8. Abuse controls, initial quota policy and budget ceiling.
9. Acceptance thresholds for private beta.

No paid service should be provisioned and no production customer data should be processed before the relevant approvals.

## 10. Red-team review

**Verdict: CONDITIONAL PASS for discovery and specification only. FAIL for implementation or launch authorization at this stage.**

| Severity | Finding | Required mitigation |
|---|---|---|
| HIGH | Project-scoped chat may be a weak differentiator against established assistants and project tools. | Validate a recurring user problem and repeat-use behaviour before building beyond a prototype. |
| HIGH | Persistent conversations create sensitive-data, retention and provider-processing exposure. | Approve data lifecycle and provider terms; implement tested access controls before real data. |
| HIGH | Tenant isolation defects could expose private conversations. | Enforce server-side authorization and automated cross-account negative tests on every protected operation. |
| MEDIUM | Provider costs can exceed revenue if quotas, retries or abuse controls are weak. | Meter usage, cap requests, bound retries and enforce spend/rate limits before provider calls. |
| MEDIUM | A single-provider first slice creates vendor dependency and outage risk. | Use a narrow server-side provider adapter and explicit failure states; defer multi-provider complexity. |
| MEDIUM | No primary audience or willingness-to-pay evidence is recorded. | Conduct discovery and test repeat usage before commercial scope is fixed. |
| LOW | Premature abstraction could make the first slice harder to deliver. | Keep the implementation modular but limited to the actual workflow. |

**Strongest argument against proceeding:** A project container around a generic AI chat may add navigation and persistence without solving a sufficiently important customer problem. If users do not return to projects or value the organisation layer, the slice creates cost and privacy obligations without meaningful differentiation.

## 11. Decision record

- **Decision ID:** PROD-0001
- **Status:** PROPOSED
- **Decision:** Validate a project-scoped assistant conversation as the candidate first vertical slice for NOVARA Intelligent.
- **Not decided:** Primary customer segment, architecture/vendor selection, provider/model, pricing, quotas, retention and launch date.
- **Approval required:** Bhigfhavee.
- **Next review trigger:** Completion of customer discovery and architecture/security review.
