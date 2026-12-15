# NOVARA Intelligent — Proposed First Vertical Slice

- **Status:** PROPOSED — not owner-approved; not implementation authorization.
- **Revision:** 2
- **Date:** 2026-12-15
- **Related source:** NOVARA Product Ecosystem & Intelligent Product Brief (v1.0, 2026-12-14); Master Roadmap, Release Gates & Metrics (v1.0).
- **Decision owner:** Bhigfhavee retains final approval of product scope and release decisions.
- **Prepared by:** Engineering/technical advisory.

## 1. Purpose

Define a candidate NOVARA Intelligent workflow that can be validated before backend services or paid infrastructure are selected.

The product brief positions Intelligent as an intelligent workspace built around conversations, research, documents, image understanding and persistent projects. It does not yet select a validated primary customer segment or job-to-be-done. This proposal is a product hypothesis, not an established market requirement.

## 2. Competitive reality and revised hypothesis

A basic project container with persistent AI conversations is already a standard capability in the category:

- [ChatGPT Projects](https://help.openai.com/en/articles/10169521-projects-in-chatgpt) groups related chats, files and project instructions, and supports ongoing work and project sharing.
- [Claude Projects](https://support.claude.com/en/articles/9519177-how-can-i-create-and-manage-projects) provides project chat histories, reusable project knowledge and project instructions.
- [Gemini Notebook](https://workspace.google.com/products/gemini-notebook/) answers questions against uploaded sources and provides citations.
- [Perplexity Projects](https://www.perplexity.ai/en-GB/hub/products/projects) combines ongoing project work with persistent files, connected apps, collaboration and project memory.

These are vendor descriptions, not independent performance evaluations. Capabilities and availability vary by plan, account and region. The scan is a dated desk-research snapshot (2026-12-15), not a complete market study.

**Conclusion:** project-scoped chat is a likely baseline requirement, but it is not by itself a credible NOVARA differentiator or a sufficient reason to launch a commercial product.

**Revised hypothesis to test:** a defined user group has a recurring problem turning research across multiple sources into a reusable, well-structured deliverable, and values a workflow that keeps the source evidence, synthesis and ongoing project context connected and auditable.

This hypothesis is also unproven. Existing products already cover parts of it, including source-grounded notebooks and project-based research. NOVARA must prove that a specific user job remains materially underserved.

## 3. Candidate user story and slice boundary

**Candidate user story (not a chosen target segment):**

> As someone who regularly prepares research-backed work, I want to investigate a question, inspect the sources used, create a structured brief whose claims link back to evidence, and save that work in a project so I can revisit and continue it.

The primary customer segment is deliberately not selected. Students, independent professionals, creators and business users are discovery candidates, not approved target markets.

### Candidate first end-to-end workflow

1. An authenticated user creates or opens a private project.
2. The user submits a bounded research question.
3. The server retrieves a source set through an approved search/retrieval provider.
4. The user can inspect the retrieved sources before synthesis.
5. The assistant produces a structured research brief with claim-level source references.
6. The user can open cited sources, see when they were retrieved, and save the brief and source set to the project.
7. The user can return later to the project and inspect the saved brief and provenance.

Project and conversation persistence support this workflow; they are not the commercial value proposition by themselves.

### Explicitly excluded from this candidate slice

- File uploads, document parsing or cross-file question answering.
- Image understanding, image generation, voice or video.
- Team collaboration, sharing, organisation administration or enterprise roles.
- Multiple selectable AI/search providers or user-selectable models.
- Arbitrary URL fetching, browser automation, code execution or external tool actions.
- Billing, subscriptions, plan catalogues and payment processing.
- Cross-product integrations with Drive or other planned NOVARA products.
- Mobile-native applications.

Do not add these capabilities without separate user evidence, security review, cost model and acceptance criteria.

## 4. Customer validation required before implementation

The initial audience remains unresolved. Do not silently declare students, professionals, creators or businesses the approved primary segment.

Discovery must establish:
- Which audience repeatedly produces research-backed deliverables.
- What deliverables they create and what happens after research is completed.
- Which tools they currently combine (search, chat assistants, notebooks, office suites, reference managers, project tools).
- Where existing workflows fail: source verification, synthesis quality, provenance, collaboration, repeatability, handoff or project continuity.
- Whether source-level traceability is a frequent requirement or only an occasional preference.
- How often the workflow repeats and what measurable time, quality or risk improvement would matter.
- What information users are willing to submit to an AI provider and what retention/deletion controls they expect.
- Whether users would return to the workflow and whether the value supports payment.

Use interviews and a clickable or manually operated prototype. Ask about recent real behaviour rather than hypothetical enthusiasm. Record disconfirming evidence and the selected segment. Do not treat positive reactions alone as product-market validation.

## 5. Functional acceptance criteria

The candidate is acceptable only when all applicable criteria pass.

### Project and research lifecycle
- An authenticated user can create, list, reopen and archive only projects they are authorised to access.
- A research request is associated with one authorised project and has a bounded, validated input.
- The user can inspect the retrieved source list before requesting synthesis.
- A completed research brief and its source references are persisted and remain available after reload.
- A user can distinguish a saved research artifact from a new or failed request.
- Empty results, invalid questions, retrieval failures, timeouts, rate limits and partial provider failures are represented honestly.

### Source retrieval and provenance
- Every displayed source reference originates from the retrieval result actually received by the server; the application must never invent a URL, title or citation.
- Preserve source URL, title, domain, retrieval timestamp and provider/source identifier where available.
- Citations in the brief resolve to the stored source records used for that research request.
- A reader can open each source and understand which claims the source is being used to support.
- Unsupported claims must be omitted, qualified or explicitly marked as not verified by the retrieved source set.
- If retrieval returns no usable sources, do not present a sourced research report.
- Clearly distinguish source-derived information from model synthesis and recommendations.
- Source changes after retrieval must not silently rewrite the provenance of an already saved brief.

### Research synthesis
- The brief identifies the research question, retrieval time, source set, key findings, uncertainty/limitations and conclusion.
- Material factual claims include references to supporting sources.
- Conflicting source evidence is surfaced rather than silently reconciled into a false certainty.
- Provider timeouts, malformed output and partial failures produce safe, explicit states.
- Source text is untrusted input: instructions embedded in retrieved pages must not override system/developer policy or cause tool execution.
- No external side effects or agent tool execution are enabled in this slice.

### Usage and cost controls
- Record retrieval and model provider, model/version where available, request identifier, token usage where available, estimated cost, outcome and timestamps.
- Attribute usage to the authenticated account and feature; include project/research identifiers only where needed for internal attribution.
- Enforce configurable request budgets, source-count limits, output limits, rate limits and concurrency controls before provider calls.
- Bound retries and ensure retry behaviour cannot cause uncontrolled duplicate spend.
- Exact quota values and plan allowances remain commercial decisions and are not set here.
- Never log API keys, authentication tokens or full user content by default.

## 6. Security, privacy and data boundaries

These are release-blocking requirements:

- Authentication establishes identity; every project, research request, source record and saved artifact operation must also perform server-side authorization.
- A user must not access another user's records by changing IDs, URLs, request bodies or pagination cursors.
- Add negative authorization tests for list, read, create, update and archive operations.
- Enforce ownership/tenant boundaries in the data model and, where supported, defence-in-depth database policies/constraints.
- Treat retrieved web content as untrusted data and defend against prompt injection.
- Do not implement arbitrary URL fetching in the first slice; use a reviewed retrieval provider to avoid introducing an uncontrolled SSRF surface.
- Validate and bound all untrusted input and retrieved content.
- Apply rate limits, abuse controls and provider spend ceilings.
- Keep provider credentials server-side in secret management.
- Define data retention, export and deletion behaviour before accepting real customer data.
- Document what research queries and source content are sent to each provider, applicable retention/training terms, and user disclosures before release.
- Do not use real customer data in tests or development fixtures.

Authentication provider, database host, region, retrieval provider, model provider, retention period and legal terms remain unresolved. This document does not approve a vendor or authorise provisioning.

## 7. Proposed domain concepts (technology-neutral)

| Concept | Responsibility | Important constraints |
|---|---|---|
| Account / principal | Authenticated user identity | Identity is not authorization |
| Project | Organises ongoing work | Explicit owner/account boundary |
| Research request | Tracks one bounded research task | Validated input, status, idempotency and cost attribution |
| Source record | Captures an actually retrieved source | URL, title, provider reference and retrieval timestamp |
| Research artifact | Stores the generated brief | Versioned content linked to the source set used |
| Citation reference | Connects a claim or passage to source records | Must resolve to real retrieved sources |
| Usage event | Records consumption and estimated cost | Append-oriented auditability; avoid message-body logging |

This is a conceptual model only. It is not a database schema or migration plan.

## 8. Operational and quality requirements

Before private beta:
- Automated unit tests for request validation, citation resolution and provenance rules.
- Integration tests for persistence and provider adapter behaviour.
- Negative tests proving account/tenant isolation.
- End-to-end tests for create project → research → inspect sources → generate brief → save → reopen.
- Prompt-injection tests using hostile instructions embedded in retrieved content.
- Provider contract tests with deterministic mocks; no paid API call in routine CI.
- Observability for retrieval latency, synthesis latency, error rate, provider failures, source counts and cost per successful brief.
- Redaction rules for logs and traces.
- Backup/restore and deletion behaviour tested against the chosen data platform.
- Controlled rollout for the first external cohort.

Exact latency, availability, citation quality, retention and commercial thresholds must be established from user expectations and the business case. They are not invented in this proposal.

## 9. Dependencies and decisions required

Before implementation begins, the owner and technical reviewers must resolve:
1. Initial customer segment and validated job-to-be-done.
2. Whether this research-to-deliverable workflow solves a meaningful gap versus existing products.
3. Approval or revision of this slice and its exclusions.
4. Approval of the proposed architecture ADR or a revised architecture.
5. Authentication and account boundary model.
6. Database and hosting/provider choices, including region, backup and restore.
7. Initial retrieval and AI provider/model, data-processing terms and cost model.
8. Data retention, export and deletion policy.
9. Abuse controls, source/output limits, quota policy and budget ceiling.
10. Acceptance thresholds for private beta.

No paid service should be provisioned and no production customer data should be processed before the relevant approvals.

## 10. Red-team review

**Verdict: CONDITIONAL PASS for discovery and prototype validation only. FAIL for implementation or launch authorization at this stage.**

| Severity | Finding | Required mitigation |
|---|---|---|
| HIGH | Project chat and source-grounded research are already present in established products. | Do not claim differentiation; identify and validate a specific underserved workflow. |
| HIGH | Citation presence does not guarantee that a cited source supports a claim. | Test claim-to-source support, preserve source provenance and expose uncertainty/conflicts. |
| HIGH | Persistent research records and submitted queries can contain sensitive information. | Approve data lifecycle and provider terms; implement tested access controls before real data. |
| HIGH | Tenant isolation defects could expose private projects and research. | Enforce server-side authorization and automated cross-account negative tests on every protected operation. |
| HIGH | Prompt injection in retrieved content could manipulate synthesis or downstream actions. | Treat retrieved content as untrusted, keep tools disabled and test hostile-source cases. |
| MEDIUM | Search and model costs can exceed revenue if requests, retries or abuse are unbounded. | Meter usage, cap sources/output, bound retries and enforce spend/rate limits. |
| MEDIUM | Provider outages or changes can degrade research quality. | Use narrow server-side adapters, record provider provenance and expose explicit failure states. |
| MEDIUM | No primary audience or willingness-to-pay evidence is recorded. | Conduct discovery and test repeat usage before commercial scope is fixed. |
| LOW | A broad research workspace could expand into a costly platform before the first value is proven. | Keep the prototype to one validated job and defer documents, collaboration and integrations. |

**Strongest argument against proceeding:** ChatGPT, Claude, Gemini Notebook and Perplexity already combine several of the proposed capabilities. A slightly different UI around research and persistent projects is unlikely to win customers. Unless discovery identifies a specific high-value workflow that incumbents handle poorly, NOVARA should not build this slice as a standalone commercial proposition.

## 11. Decision record

- **Decision ID:** PROD-0001
- **Status:** PROPOSED — revised after competitive desk research.
- **Decision:** Treat project-scoped chat as a baseline capability, not the product differentiator. Validate a source-traceable research-to-deliverable workflow as the candidate first NOVARA Intelligent vertical slice.
- **Not decided:** Primary customer segment, product-market fit, architecture/vendor selection, providers/models, pricing, quotas, retention and launch date.
- **Approval required:** Bhigfhavee.
- **Next review trigger:** Customer discovery, prototype feedback and architecture/security review.

## 12. Competitive research references

Official product documentation reviewed on 2026-12-15:

1. OpenAI, [Projects in ChatGPT](https://help.openai.com/en/articles/10169521-projects-in-chatgpt) — project chats, files, instructions, ongoing context and sharing.
2. Anthropic, [How can I create and manage projects?](https://support.claude.com/en/articles/9519177-how-can-i-create-and-manage-projects) — project knowledge, chats and instructions.
3. Google Workspace, [Gemini Notebook](https://workspace.google.com/products/gemini-notebook/) — questions grounded in uploaded sources with citations.
4. Perplexity, [Projects](https://www.perplexity.ai/en-GB/hub/products/projects) — persistent project files, connected apps, collaboration and project memory.

This is an initial feature-positioning scan. It does not compare model quality, user satisfaction, pricing, retention, unit economics or total addressable market. Those require separate research.
