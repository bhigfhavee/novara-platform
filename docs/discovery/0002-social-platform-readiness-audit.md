# NOVARA Social Readiness — Repository and Supabase Audit

**Audit date:** 2026-12-15  
**Repository:** `bhigfhavee/novara-platform`  
**Audited ref:** `feature/engineering-foundation`  
**Audited commit:** `2e33b64b056616b2d77482e8523d4de4ef8b3c78`  
**Supabase project inspected:** `novara` (`lgzdwwirwiqpjobsgyui`)  
**Audit type:** Read-only discovery; no code, schema or hosted configuration changed.

## 1. Executive result

**Verdict: CONDITIONAL PASS for further architecture and UX design. Not ready for social implementation or public release.**

The repository has a small Next.js modular application and a live, active/healthy Supabase project. The inspected database currently contains only the Hub workspace foundation: `workspaces`, `workspace_members` and `projects`. All three have RLS enabled, and the live migration history contains three migrations corresponding to the repository's foundation and subsequent privilege/index hardening.

No social routes, social domain modules or social tables were present in the audited development branch. This is consistent with social being a newly approved product direction, not an existing feature to extend.

The existing foundations are a plausible starting point, but they are not enough to justify creating social tables immediately. The identity, public-profile lifecycle, visibility model, media access, moderation operations and cross-product sharing boundaries still require design and negative tests.

## 2. Repository evidence

### 2.1 Repository and branch

- Repository: `bhigfhavee/novara-platform`.
- Default branch: `main`.
- Canonical development branch identified by the project: `feature/engineering-foundation`.
- Audited development commit: `2e33b64b056616b2d77482e8523d4de4ef8b3c78`.
- GitHub connector reports read and push permission for the connected JAYJAYTGG account; repository administration permission is not present.
- A separate documentation branch was created for the social approval record. No change was made to `main` or the canonical development branch during this audit.

### 2.2 Application stack and structure

Observed package manifest:
- Next.js 16.5.1.
- React 19.3.1.
- TypeScript 5.9.3.
- Supabase SSR 0.12.7 and Supabase JS 2.120.0.
- Vitest 4.1.12.
- Node engine requirement: >=22.

Available scripts include build, lint, typecheck and Vitest. The remote inspection did not execute these scripts; no claim is made that this audit ran the application test suite.

The route tree contains:
- Public root page.
- Login, signup, password recovery and reset routes.
- Auth callback.
- Authenticated Hub overview and product directory.
- Standalone workspaces and workspace detail routes.
- NOVARA Intelligent preview.
- Account page.

The authenticated `/app` layout resolves a server-side authenticated user and redirects unauthenticated users. Hub navigation currently includes Overview, Workspaces, Applications, NOVARA Intelligent and Account settings. No social navigation item or social route exists in this audited ref.

The existing UI uses server components and server actions for workspace operations. Supabase access is server-side through the SSR client and cookie integration. This provides a reasonable pattern for authenticated social reads and mutations, but each social operation will need its own authorization contract.

### 2.3 Existing database schema

The live Supabase project reports three public tables:

| Table | Purpose | RLS |
|---|---|---|
| `workspaces` | User/team workspace container | Enabled |
| `workspace_members` | Workspace membership and role | Enabled |
| `projects` | Workspace-scoped projects | Enabled |

The inspected table listing reported zero rows in each table at audit time. This is a point-in-time count, not a claim about historical or future usage.

Live migration history:
- `20261215011639_novara_hub_workspace_foundation`
- `20261215121808_novara_public_api_least_privilege_hardening`
- `20261215122350_novara_restore_column_level_update_grants_and_fk_indexes`

The repository contains matching migration files. The schema includes foreign keys to `auth.users`, workspace membership constraints, indexes, RLS policies and a narrowly scoped workspace-creation RPC.

### 2.4 Existing access-control posture

Observed RLS policy design:
- Workspace reads are limited to the creator or a recorded member.
- Workspace creation requires the current authenticated user as creator.
- Workspace updates require owner/admin membership.
- Workspace deletion requires owner membership.
- Membership reads are limited to the current user's own membership records.
- Initial owner membership creation is constrained by a private helper that checks the workspace creator.
- Project reads and writes are scoped to workspace membership.
- Project deletion is limited to workspace owners/admins.

The migration history also applies least-privilege grants and restricts updates to mutable columns, preventing ordinary authenticated clients from changing ownership or tenant-boundary columns.

Existing pgTAP tests exercise workspace RLS and cross-tenant isolation. These are useful patterns, but they do not test social visibility, follower relationships, blocks, private communities, moderation access or search/feed leakage.

## 3. Environment and source-of-truth discrepancy

The connected Bhigfhavee Supabase account exposes a project named `novara`, in `eu-west-1`, with status `ACTIVE_HEALTHY`. Its live schema and migration history align with the repository's Hub workspace foundation.

However, `supabase/README.md` on the audited branch still states that no NOVARA-owned Supabase project is connected to the engineering workflow and instructs the team to connect or create one.

The project name and account visibility are not sufficient proof of company ownership, billing responsibility, legal control or production designation. Therefore:

- **Verified:** a project named `novara` is accessible through the connected Bhigfhavee Supabase account and is active/healthy.
- **Not yet verified:** whether the project is formally company-owned, who controls billing and recovery, whether it is development/staging/production, and whether its region/plan/backups/data terms have been approved for customer data.
- **Required action:** reconcile the README and environment register only after the owner confirms project governance. Do not create another project or move data merely to resolve the documentation mismatch.

## 4. Readiness findings

| Severity | Finding | Consequence | Required action |
|---|---|---|---|
| HIGH | Supabase ownership, billing and environment designation are not established by the available project metadata. | Risk of placing social/customer data in an account or environment without approved governance. | Confirm owner, billing, recovery, environment, region, plan, backups and data terms. |
| HIGH | No social visibility or block model exists in schema or tests. | A feed/search implementation could leak private or blocked content if designed ad hoc. | Specify one authoritative visibility model and test every retrieval surface. |
| HIGH | No moderation queue, report workflow, audit model or appeal path exists. | Public access would create an unmanaged abuse and support obligation. | Design operational workflow and staffing assumptions before public beta. |
| HIGH | Cross-product resource authorization is not implemented as a shared social contract. | Sharing Drive or Intelligent content could bypass product permissions. | Use server-side resource resolvers and explicit share grants; never trust client-supplied resource IDs alone. |
| MEDIUM | No social media storage, validation or scanning strategy exists. | Uploads can create privacy, malware, copyright and bandwidth risks. | Decide media limits, private/public buckets, signed access, validation and moderation. |
| MEDIUM | Existing workspace membership policies expose each user's own membership rows, not a full organisation membership directory. | Social community membership and organisation admin views cannot simply reuse current workspace assumptions. | Design separate social membership policies and explicit admin authorization. |
| MEDIUM | No social notification or search/indexing infrastructure exists. | These features can expand scope and introduce secondary privacy leaks. | Keep first slice simple; defer advanced indexing and fan-out until measured need. |
| LOW | Existing navigation has no social entry point. | Social information architecture and route placement remain unvalidated. | Prototype navigation and responsive layouts before implementation. |

No Critical finding was identified from this limited read-only inspection. This does not constitute a full penetration test or formal security assessment.

## 5. Architecture recommendations for the next design stage

### 5.1 Preserve the modular monolith

Add a bounded social domain inside the existing application. Keep data relational and enforce access at the database and server boundaries. Do not add a social microservice, separate auth provider or independent social database at this stage.

### 5.2 Keep account identity separate from public social identity

Use the authenticated account UUID as the internal principal. Create a social profile record with a unique normalized username and explicit profile visibility. Do not use mutable email or display name as a social identifier. Public profile fields must be deliberately selected; billing and auth metadata must never be exposed by profile queries.

### 5.3 Make visibility an explicit domain model

The design must define:
- Public content.
- Authenticated-member content.
- Follower/restricted content if approved.
- Community-scoped content.
- Private/draft content.

Every read path must share the same rules: profile, feed, direct post URL, comments, search, autocomplete, notifications, bookmarks, media access and cached representations. Blocking must be evaluated in both directions where appropriate and must suppress interaction and discovery, not merely hide UI controls.

### 5.4 Use resource references for cross-product sharing

A social attachment should refer to a source resource through a stable identifier and type, not copy the original private file or project into social storage. A server-side resolver must verify:
- The requester can access the source resource.
- The user explicitly selected it for sharing.
- The target audience is permitted.
- The share grant remains valid and has not been revoked.
- The source resource has not been deleted or made private.

A public social post must not automatically make its source Drive file public.

### 5.5 Keep feed delivery simple

For the first private slice, use indexed, cursor-paginated database queries for chronological posts from followed users and joined communities. Avoid broad feed fan-out, complex recommendation services and realtime presence. Establish query bounds and pagination tests before cohort growth.

### 5.6 Design moderation before public publishing

Minimum operational entities and flows must cover user reports, moderation cases/actions, reviewer identity, evidence references, action reason, status transitions and appeal outcome. Define who reviews reports, how urgent cases are escalated, and how evidence is retained/deleted. Automated scoring may assist triage but cannot replace a review/appeal process for consequential actions.

## 6. Recommended first implementation slice — proposal only

This is a recommended scope for a separate implementation approval, not an instruction to migrate the hosted database.

### Include
1. Public social profile creation and edit, with a stable username and conservative default visibility.
2. Follow/unfollow.
3. Block/unblock with server/database enforcement.
4. Text-only posts with explicit audience and delete/edit lifecycle.
5. Chronological Following feed with cursor pagination.
6. Public community directory and basic public/restricted/private community membership.
7. Minimal comment/reaction support only if moderation controls ship in the same slice.
8. Report content/profile/community and a minimal moderator queue.
9. Essential notification records, initially in-app only.
10. Audit events for moderation and privileged actions.

### Exclude
- Direct messaging.
- Video or audio uploads.
- Live streaming and realtime presence.
- Algorithmic recommendations.
- Creator monetisation.
- Paid communities.
- Public API.
- Complex organisation administration.

### Acceptance criteria
- Unauthenticated users cannot read member-only or private data.
- Unrelated users cannot access private profiles, posts, communities or attachments.
- A blocked user cannot follow, mention, comment on, react to or discover the blocking user through supported social surfaces.
- Community membership is required for community-scoped content; membership does not grant workspace or Drive access.
- Feed and search never reveal hidden posts through snippets, counts or cached results.
- Report submission is rate-limited and creates an auditable case.
- Moderator actions are role-restricted and recorded; users have an appeal path for consequential restrictions.
- Cross-user negative tests cover owner, follower, non-follower, blocked user, member, non-member, moderator and anonymous roles.
- Usage and media limits are enforceable server-side.
- Backup, deletion and retention behaviour is documented and tested.

## 7. Red-team conclusion

The strongest argument against starting implementation now is that the social system would introduce a permanent trust-and-safety workload before NOVARA has validated its first commercial workflow or built a substantial active user base. A technically functional feed without moderation capacity and clear privacy enforcement would be a liability, not a product milestone.

The appropriate next step is not to create tables immediately. First resolve environment governance, approve the precise private-beta slice, complete a data/authorization design, define moderation operations and test the proposed visibility matrix. Then implement on a feature branch with local database tests and a non-production hosted verification environment.

## 8. Audit limitations

This audit used repository metadata and file reads, Supabase project metadata, live table metadata, migration history and read-only policy queries. It did not:
- Clone or execute the application locally.
- Run lint, typecheck, build or Vitest.
- Run the Supabase CLI or pgTAP suite.
- Inspect production logs, billing, backup configuration or secrets.
- Perform a penetration test.
- Verify the legal ownership of the Supabase organisation/project.

These remain separate verification tasks.
