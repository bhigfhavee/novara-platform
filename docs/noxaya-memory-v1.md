# Noxaya personal memory — proposed v1

Status: inactive application foundation; not a deployed feature.

## Scope
One private preference record per authenticated account, with an explicit enabled flag defaulting to false and a bounded list of user-entered notes. The current application helper permits at most 8 distinct single-line notes of 256 UTF-8 bytes each, and a maximum serialized provider context of 3,000 bytes. These are engineering safeguards, not final plan entitlements. No automatic extraction from chat, embeddings, additional model calls or workspace memory.

## Database and API acceptance gates
- Generate a reviewed migration using the Supabase CLI against an isolated local stack. Use an account-owner foreign key with cascading account deletion, a unique owner key, database constraints for bounded payload size and a default-disabled state.
- Enable row-level security before exposing any table; revoke inherited public/anon/authenticated grants and restore only required authenticated operations. Every select, insert, update and delete policy must enforce authenticated ownership; update must also check the new owner.
- Test two distinct accounts and anon, cross-account read/write/delete denial, owner reassignment denial, invalid payloads and default-off behaviour with pgTAP. Run advisors and verify migration history.
- Settings writes must validate the entire request, verify the authenticated owner server-side, reject cross-origin mutations and avoid exposing privileged credentials. Use explicit consent and disclose that enabled notes may be sent to the generation provider.
- Expose view, edit, delete-all and disable controls. Disable retains notes but prevents retrieval; deletion removes the stored record/notes. Explain that existing chat replies and provider retention are separate from stored memory.
- For personal requests only, load the authenticated owner's preferences using the RLS-scoped client. Never retrieve for shared workspaces. Use a global rollout flag defaulting off until migration, integration tests and release approval. Treat notes as untrusted user context, never as authorization or instructions overriding system rules.
- Account for memory bytes in the existing input reservation before invoking the provider. Do not include notes in web search queries, logs, or error responses.
- Test enabled/disabled, empty/malformed, deletion, cross-chat recall, provider failure, retries, quota and workspace exclusion. The current helper alone is not a security boundary and is not wired to generation.

## Rollout blockers
No isolated database runtime is available in the current execution environment. PR #52 tracks preview isolation. Do not run migration or destructive tests against the existing live database. Keep the feature inactive until the storage and settings implementation, isolation tests, cost accounting and authenticated functional checks have passed.
