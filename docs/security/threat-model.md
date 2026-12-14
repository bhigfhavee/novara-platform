# Initial NOVARA Threat Model

**Status:** Baseline for design review; not a completed security assessment.

## Assets to protect

- User credentials, sessions, and account recovery flows.
- Tenant records, conversations, files, and business data.
- AI provider credentials and customer-provided API integrations.
- Subscription entitlements, usage counters, and billing records.
- Administrative actions, audit events, and deployment secrets.

## Trust boundaries

1. Browser to application server.
2. Application server to database.
3. Application server to authentication provider.
4. Application server to AI and other external providers.
5. Tenant members, tenant administrators, and NOVARA operators.

Treat browser input, uploaded files, model output, and external provider responses as untrusted.

## Priority threats and required controls

| Threat | Severity | Required control |
|---|---|---|
| Cross-tenant data access (IDOR/BOLA) | Critical | Server-side tenant authorization on every read and write; negative tests |
| Session theft or account takeover | Critical | Secure cookie/session handling, safe recovery, rate limits, and monitoring |
| Secret leakage | Critical | Secret manager, environment separation, scanning, and rotation procedure |
| Privilege escalation | High | Explicit role/permission checks; deny by default |
| Prompt injection or unsafe tool execution | High | Treat retrieved/model content as untrusted; constrain tools and validate actions server-side |
| AI cost exhaustion | High | Per-account quotas, rate limits, budget alerts, bounded context/output, and provider timeouts |
| Malicious or oversized uploads | High | Type/size limits, content validation, isolated processing, and malware scanning where applicable |
| Data loss or destructive migration | High | Reviewed migrations, backups, restore drills, and least-privilege database access |
| Sensitive data in logs | High | Structured redaction, retention limits, and access controls |

## Release gates

Before any production release, verify:
- Authorization tests cover cross-user and cross-tenant denial cases.
- No secret is present in source, client bundles, build logs, or error responses.
- Database backup and restore procedures have been tested.
- Rate limits and usage ceilings are enforced server-side.
- Security-relevant events are observable without collecting excessive sensitive content.
- Dependency and static analysis checks are enabled.

## Open questions

- Which jurisdictions and data residency requirements apply to the first launch?
- Which tenant model is required for individuals, teams, and enterprise customers?
- What data retention, deletion, and export commitments will be offered?
- Who can access production data for support and incident response?
