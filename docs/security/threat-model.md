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


## Workspace membership authorization implementation

The initial Hub schema uses PostgreSQL Row Level Security for workspaces, workspace memberships, and projects. Tenant-owned reads and writes are constrained by membership records, while role-sensitive operations use explicit owner/admin predicates.

A policy recursion defect was found during local database testing: the workspace-membership insert policy checked the parent workspace through a SELECT policy that itself consulted workspace memberships. That recursive policy evaluation prevented the `create_workspace` operation from inserting its initial owner membership.

The reviewed schema now uses a deliberately narrow helper, `private.is_workspace_creator(uuid)`, for this creator check. Because the check must inspect the creator row without re-entering the same RLS policy chain, the helper is `SECURITY DEFINER`. Its safeguards are mandatory:

- The helper lives in the non-exposed `private` schema, not the API-exposed `public` schema.
- Its `search_path` is empty, and all referenced objects are schema-qualified.
- It returns only whether the current `auth.uid()` created the supplied workspace; it does not return workspace data or membership data.
- It explicitly rejects a null authenticated user.
- Schema usage and function execution are revoked from `PUBLIC` and `anon`; only `authenticated` receives the minimum usage/execute grants needed by the RLS policy.
- The ordinary workspace and project policies remain in force. This helper is not a general-purpose authorization bypass.

Do not expand this helper to return tenant records, arbitrary membership state, or privileged mutations. Any change to it requires a security review and updated negative database tests.

### Verification status

The local pgTAP suite exercises three principals (workspace owner, ordinary workspace member, and an unrelated tenant owner) against a clean local Supabase database. It currently contains 37 assertions covering RLS activation, tenant isolation, workspace creation and owner membership, project permissions, role escalation attempts, and protected ownership fields.

GitHub Actions passed the application CI and local database test workflow on commit `d5f333b32921b974764146af226285bf1ad1bff8`. This is local-schema verification only; live signup, hosted migration application, and hosted cross-tenant isolation remain release gates.
