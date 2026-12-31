# Decision reconciliation register

## Decision 001 — Engineering foundation

- Date: 2026-12-31
- Determination: Approved with recommended conditions by JAYJAYTGG, acting under delegated engineering authority. Owner ratification remains required for matters reserved to Bhigfhavee.
- Original record: [ADR 0001](0001-engineering-foundation.md)
- Supporting record: [Architecture overview](../architecture/overview.md)

Retain the modular monolith, Next.js, TypeScript, Tailwind CSS, PostgreSQL, Supabase Auth, Zod, Vitest, Playwright and Vercel as the engineering baseline; shadcn/ui remains optional. This is a technology direction, not verification of installed dependencies.

Conditions: retain modular architecture until independent services are demonstrably necessary; enforce server-side authorization and database access controls; isolate external providers behind appropriate adapters; require separate production-readiness approval; do not interpret this decision as authorization for paid infrastructure. Preview database isolation, provider limits, browser testing and recovery testing remain verification items.

The original proposal is preserved for historical traceability. This entry records the subsequent engineering determination, not owner approval or release authorization.

## Decision 002 — Zero-spend development policy

- Date: 2026-12-31
- Determination: Approved with recommended conditions by JAYJAYTGG for the current development phase; formal company financial policy remains pending Bhigfhavee's ratification unless explicitly delegated.
- Original record: [Zero-spend development policy](../operations/0003-zero-spend-development-policy.md)

Keep incremental development expenditure at $0 temporarily. Use legitimate free tiers without compromising security, reliability or data integrity. Paid services require separate authorization. Free AI providers are not automatically permanent production infrastructure. Public launch requires infrastructure readiness and a validated operating budget. The $10,000 reserve is a target, not confirmed capital.

Preserve the original proposal and its historical status. This determination does not authorize spending or public release.

## Decision 003 — Integrated social ecosystem

- Date: 2026-12-31
- Determination: JAYJAYTGG approves the recommended restricted implementation scope. Bhigfhavee's existing product-direction approval is preserved; material product scope changes require owner ratification.
- Original records: [Social ecosystem ADR](0002-integrated-social-ecosystem.md), [product specification](../product/0002-integrated-social-ecosystem.md), [social data architecture](../architecture/0002-social-data-model-and-authorization.md).

Prioritize Intelligent and Hub identity, account management, profiles, preferences, navigation, recent activity and shared settings. Introduce cross-product sharing incrementally. Defer feed, follows, posts, reactions, comments, communities, direct messaging and creator monetization; exclude livestreaming from initial release and reject a standalone social application. Preserve existing engineering work, but withhold public social access until privacy, authorization, blocking, reporting, moderation and abuse controls are verified. Feature-level implementation status and schema approval remain separate verification items. This record does not authorize a release or migration.

## Decision 004 — NOVARA Intelligent product scope

- Date: 2026-12-31
- Determination: JAYJAYTGG approves the revised MVP scope as a development determination; final product-direction ratification by Bhigfhavee remains pending.
- Original record: [PROD-0001](../product/0001-intelligent-first-vertical-slice.md), preserved historically; revised scope is its proposed successor pending owner ratification.

NOVARA Intelligent is the intelligent workspace and Noxaya its assistant. Research is a core capability, not the sole purpose.

MVP: AI conversations, persistent conversation history, streaming, web search and citations, Markdown/math/code rendering, TXT/PDF/DOCX analysis, message editing and regeneration, conversation management, usage metering and quotas, responsive UI, secure authentication and authorization.

Conditional expansion: image understanding, persistent projects, long-term AI memory, research artifact management and cross-product integration. Defer voice/audio transcription, image/video generation, autonomous agents, browser automation, code execution, external actions, multi-model selection, enterprise collaboration and native mobile applications beyond MVP.

Retain original security, provenance, customer validation and cost-control requirements. Verify each capability against code and tests. No pricing, public release or product-market fit is approved by this determination.

## Decision 005 — AI providers and integration architecture

- Date: 2026-12-31
- Determination: JAYJAYTGG approves the recommended provider-independent engineering architecture with controlled activation. Permanent commercial provider selection and paid consumption require separate owner approval.
- Original records: [AI provider integration](../architecture/ai-provider-integration.md), [web search](../architecture/0008-intelligent-web-search.md), [usage control](../architecture/0004-intelligent-usage-control-foundation.md).

Retain Cloudflare Workers AI for development generation and private testing; retain Exa conditionally for search; keep Gemini inactive as an alternative and Groq audio inactive until voice is approved. Defer OpenAI, Anthropic and other providers until justified. Require server-side adapters and credentials, authorization, durable usage enforcement, privacy and financial review, and no uncontrolled automatic fallback. No paid activation, final allowances, permanent commercial provider commitment or release authorization is granted. Live configurations, pricing, terms and runtime behavior remain unverified in this reconciliation.

## Decision 006 — Usage limits, quotas and cost governance

- Date: 2026-12-31
- Determination: JAYJAYTGG approves usage governance architecture; final numerical allowances are deferred. Commercial entitlements and paid expenditure require separate owner approval.
- Original records: [usage control](../architecture/0004-intelligent-usage-control-foundation.md), [server ledger](../architecture/0005-intelligent-server-usage-ledger-client.md), [web search](../architecture/0008-intelligent-web-search.md).

Require durable usage accounting, atomic reservations, idempotency, concurrency and abuse controls, per-account/provider/request limits, cost attribution, expenditure ceilings, visible balances and fail-closed enforcement. Enforce all applicable company, provider, entitlement, account and request boundaries. Reject unlimited processing, hardcoded commercial entitlements and unauthorized paid overages. Existing provisional development limits remain configurable safeguards, not approved numerical allowances or customer entitlements. Paid consumption remains prohibited absent separate authorization. Runtime enforcement and cost schedules require verification.

## Decision 007 — Security, privacy and data governance

- Date: 2026-12-31
- Determination: JAYJAYTGG approves the recommended security and privacy engineering governance. Formal legal policies, retention periods and material risk acceptance remain subject to owner approval and applicable law.
- Original records: [authentication posture](../security/authentication-posture.md), [integration workflow](../operations/0004-integration-branch-workflow.md).

Require server-side authentication and authorization, RLS, tenant isolation, email verification before public launch, password recovery, leaked-password protection or reviewed equivalent, privileged-account MFA, user MFA before commercial maturity, rate limits, secure secrets, sensitive-operation audit logs, backup/recovery, isolated testing and incident response. Prohibit production database resets. Require explicit data rights, conversation confidentiality, no cross-account memory access, data minimization, deletion and export before public launch, provider disclosures, no private-content training without informed consent, no raw conversation logging by default, and applicable regulatory compliance. Retention periods require separate approval.

Critical findings block affected implementation or release; high findings require remediation or documented permissible owner risk acceptance; medium findings require mitigation and accountable ownership; low findings enter maintenance. Zero-spend policy cannot override mandatory security; postpone affected release if necessary. Existing security findings and runtime controls require verification. No release or legal policy approval is granted.

## Decision 008 — Repository governance, branch management and release authority

- Date: 2026-12-31
- Determination: JAYJAYTGG approves strengthened repository governance under delegated engineering authority. Bhigfhavee retains reserved product, commercial, financial, ownership, material risk acceptance and production release authority.
- Original records: [README](../../README.md), [integration workflow](../operations/0004-integration-branch-workflow.md), [release QA](../operations/0005-release-qa-2026-12-27.md).

Protect main for stable releases and develop for integration. Use scoped feature, fix, docs, security and chore branches; audit legacy branches for unique changes and deployment dependencies before retirement. Require approved scope, repository inspection, technical checks, security review, pull requests, human review and passing CI before integration; verify integrated preview and obtain separate owner approval for release. No force pushes, unreviewed merges or unauthorized visibility changes. ChatGPT has no approval authority.

Use unique decision IDs, accountable decision-makers, approval evidence, scope and status. Track approval (proposed, approved, approved with conditions, pending ratification, deferred, rejected, superseded), implementation, verification and release separately. Audit branch protections, public repository secrets exposure, documentation drift, duplicate IDs, legacy branches and PRs, and approval-to-commit traceability. Verify whether the README's OpenAI adapter is inactive in accordance with Decision 005. This determination does not itself configure branch protections, authorize branch deletion or approve production release.

## Decision 009 — Commercial and subscription governance

- Date: 2026-12-31
- Determination: JAYJAYTGG approves the recommended commercial governance framework; formal commercial ratification by Bhigfhavee remains pending unless explicitly delegated.

Retain Free, Plus, Pro, Pro+, Max, Business, Enterprise and Education as planned names, not simultaneous launch commitments. Retain freemium and recurring subscriptions; permit standalone purchases and optional add-ons. USD is the reference pricing standard, not an exclusive payment currency. Local-currency support and regional pricing require validation. Reject unlimited expensive AI processing and unauthorized paid overages; prohibit sale of private user data. Defer final prices, numerical allowances, payment provider selection, advertising and launch authorization.

Sequence private alpha without paid subscriptions, commercial validation, limited financially validated initial tiers, then justified expansion. Require enforceable entitlements, reliable billing lifecycle, measured consumption, verified provider costs, payment fees, taxes, refunds, fraud, support, security and sustainable margins before accepting payments. Preserve zero-spend development policy and distinguish the $10,000 target reserve from confirmed capital. Customer demand, unit economics and payment infrastructure remain unverified. No spending, payment activation or release is authorized.

## Decision 010 — Product ecosystem and expansion priorities

- Date: 2026-12-31
- Determination: JAYJAYTGG approves the portfolio and sequential expansion governance; final strategic ratification remains reserved to Bhigfhavee.

Retain NOVARA Hub, Intelligent, Drive, Business, Image Studio, Website Studio, Video Studio, Education and Market as portfolio directions, not blanket implementation authorization. Prioritize governance reconciliation, engineering foundation verification, essential Hub capabilities, revised Intelligent MVP, private testing, commercial readiness, authorized public launch and then evidence-driven expansion. Intelligent remains the first intended commercial launch; Noxaya is its assistant and research remains a capability unless a separate product is justified. Retain shared identity and independent product interfaces without speculative infrastructure or premature microservices. Defer the other seven products without a fixed order; require separate approval, customer evidence, financial and engineering capacity before implementation. Reject simultaneous portfolio development and arbitrary launch deadlines. No public release or spending is authorized.

## Initial reconciliation milestone

All ten initial determinations have been recorded. This is not an exhaustive repository audit or evidence of implementation compliance. Reserved owner decisions remain pending ratification. Next: comprehensive branch and pull request audit, implementation compliance audit, documentation reconciliation, technical remediation, integration review and verification, then authorized development. Preserve historical records and do not merge or release without applicable review and approval.

## Owner ratification — 2026-12-31

Bhigfhavee explicitly confirms approval of all matters presented in the reconciliation and prior handover and directs development to proceed. All ten initial determinations are owner-ratified within their recorded scope and conditions. Deferred prices, allowances, payment provider selection and other expressly deferred matters remain deferred. This does not establish runtime verification or authorize unspecified expenditure or a specific production release. Proceed with engineering stabilization and approved MVP development without repeating these approval requests.
