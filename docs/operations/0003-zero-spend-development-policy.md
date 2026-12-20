# Zero-Spend Development Policy (Proposed)

- **Status:** Proposed — pending confirmation by Bhigfhavee
- **Date recorded:** 2026-12-15
- **Scope:** NOVARA development and pre-commercial validation
- **Decision authority:** Bhigfhavee retains final authority over financial commitments, company policy and major releases.

## 1. Objective

Keep incremental NOVARA development expenditure at **$0** while validating the engineering foundation, product value and MVP scope. This is a spending constraint, not permission to weaken security, privacy, reliability or legal compliance.

The policy does not assert that existing connected services are free of charges. Existing plans, usage and billing exposure must be checked with each provider.

## 2. Proposed operating rules

Until Bhigfhavee explicitly authorises a budget:

1. Do not upgrade subscriptions, enable paid add-ons, purchase domains or provision new paid infrastructure.
2. Do not create resources that can incur charges without checking the provider's price and obtaining approval.
3. Prefer existing free-tier services, local development, automated tests within existing allowances, and deterministic mocks.
4. Set conservative quotas and usage limits wherever provider controls permit; monitor build minutes, database usage, storage, bandwidth and AI requests.
5. Never treat a free tier as a production-readiness guarantee. Document its limits and operational risks.
6. Do not disable necessary security controls merely to fit a free plan.
7. Do not submit secrets, customer data, confidential company information or personal data to experimental AI services.
8. Record any unavoidable or suspected charge and escalate it to Bhigfhavee before further billable activity.

## 3. AI provider approach

Google Gemini may be evaluated as a potential low-cost or no-cost development provider, subject to model-specific free-tier availability, quotas, current terms, privacy conditions, regional availability and age restrictions.

It is **not approved by this document as the sole or production AI provider**.

For initial engineering:

- Keep an application-owned provider interface so models can be replaced without rewriting product logic.
- Use deterministic mocks for tests and when provider quotas are exhausted.
- Keep provider credentials server-side and out of browser bundles.
- Enforce authentication, per-user quotas, rate limits, request-size limits and abuse controls.
- Attribute requests and estimate cost per user, feature and provider, even during free-tier evaluation.
- Do not promise unlimited AI usage.
- Use synthetic or non-sensitive data for experiments unless the provider's applicable terms and data handling have been reviewed and approved.
- Verify current terms before any use involving minors, education workflows or sensitive data.

A provider's advertised free tier may have different data-use terms from its paid tier. Do not assume equivalent privacy protections.

## 4. Existing service baseline — observed, not a billing guarantee

The following observations were made through connected account tools on 2026-12-15:

- **Vercel:** The NOVARA project `novara-platform` is present under the `bhigfhave` team. A latest deployment was reported as READY. The billing-charges query returned `costs_not_found`; this is an inability to retrieve charges through that endpoint, not evidence of zero spend.
- **Supabase:** The `novara` project (`lgzdwwirwiqpjobsgyui`) was reported ACTIVE_HEALTHY in region `eu-west-1`. Its organisation, `Morrow cafe`, was reported on the Free plan. The organisation name and billing ownership should be confirmed by Bhigfhavee.
- **Vercel AI Gateway:** The 30-day project usage query returned no rows. This only indicates no usage rows were returned for that query; it does not establish that other Vercel services are free.
- **GitHub:** Existing repository access is available. Applicable plan and Actions usage were not audited in this check.

These are point-in-time observations and must be rechecked before making financial or production decisions.

## 5. Governance and approval

- Bhigfhavee is the final authority for budgets, billing arrangements, paid services and material commercial commitments.
- Development partners may inspect connected services and carry out authorised, non-billable engineering work, but access to an account does not confer billing authority.
- Do not merge this policy into the canonical development branch as an approved company policy until Bhigfhavee confirms it.
- Do not enable paid services, increase provider quotas through paid plans, or deploy production changes on the assumption that this proposal authorises them.

## 6. Exit criteria for the zero-spend phase

A future budget proposal should be based on evidence, including:

- MVP scope and customer validation results.
- Measured infrastructure and AI usage.
- Free-tier limits and failure modes.
- Security, backup, recovery and observability requirements.
- Cost attribution and enforceable quotas.
- Expected revenue or strategic value of the proposed expenditure.
- A clear maximum spend and the person authorised to approve it.

Moving beyond the zero-spend phase requires explicit approval from Bhigfhavee.

## 7. Risks and mitigations

| Risk | Severity | Mitigation |
|---|---|---|
| Hidden charges or usage overages | High | Verify provider billing dashboards; set limits and alerts where available |
| Free-tier service interruption or suspension | Medium | Design graceful degradation; maintain local tests and backups |
| AI provider data-use terms unsuitable for confidential data | High | Use synthetic data; review current terms and settings |
| AI quota exhaustion | Medium | Enforce quotas; provide deterministic fallback |
| Security controls unavailable on free plans | High | Do not launch publicly until compensating controls or an approved plan exist |
| Organisation ownership/billing ambiguity | High | Bhigfhavee confirms Supabase organisation ownership and billing responsibility |

## 8. Change history

- 2026-12-15: Initial proposal recorded following recommendation to avoid additional spending. This document is not an owner-approved financial policy until Bhigfhavee confirms it.
