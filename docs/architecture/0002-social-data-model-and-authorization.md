# NOVARA Social Data Model & Authorization Specification

**Status:** Proposed technical design; not an approved migration or implementation instruction.  
**Prepared:** 2026-12-15  
**Repository baseline:** `feature/engineering-foundation` at `2e33b64b056616b2d77482e8523d4de4ef8b3c78`  
**Related records:** ADR 0002; Product Strategy 0002; Social Readiness Audit 0002.

## 1. Purpose and decision boundary

This document translates the owner-approved integrated social product direction into a reviewable relational and authorization design.

It is deliberately **not SQL migration code**. It does not create tables, policies, functions, buckets, indexes or production configuration. Those require a separately reviewed migration plan and an approved non-production validation environment.

The design assumes:
- Existing Supabase Auth is the account identity provider.
- Existing application access uses the Supabase SSR client and authenticated server-side requests.
- Existing public tables are `workspaces`, `workspace_members` and `projects`; their current RLS and column grants must remain intact.
- Social is a bounded domain inside the current modular application.
- NOVARA Intelligent remains the first commercial launch priority.

## 2. Core security invariants

These are non-negotiable acceptance properties:

1. **Principal identity:** use `auth.uid()` as the authenticated principal. Never accept a user ID from the browser as proof of identity.
2. **Private account separation:** auth email, credentials, billing details, private preferences and account metadata are not fields in a publicly readable social profile.
3. **Explicit publication:** no draft or source product resource becomes social content without a user-initiated, server-authorized publish/share operation.
4. **Audience monotonicity:** a comment, reaction, attachment, notification or derivative reference cannot be more visible than its parent content or source authorization.
5. **Block precedence:** a block relationship suppresses discovery and interaction consistently, even if another visibility rule would otherwise permit access.
6. **Community boundary:** membership in a social community does not grant access to a workspace, project, Drive file or organisation tenant.
7. **Database enforcement:** RLS and grants enforce row-level access. Hiding controls in React is not authorization.
8. **Server-side privileged operations:** moderation, role changes, report review, content takedown and cross-product sharing are not direct client table writes.
9. **No confused-deputy trust:** a user-supplied resource ID, audience, author ID, role or moderation outcome is untrusted until verified server-side.
10. **Fail closed:** missing profile, unknown visibility, invalid membership, deleted parent, unavailable authorization dependency or unexpected policy state must not broaden access.
11. **No anonymous exposure by accident:** the private beta should not grant `anon` access. Public-web access requires a deliberate policy, indexing and abuse-readiness decision.
12. **Auditable administration:** sensitive moderation and administrative actions record actor, target, reason, time and outcome.

## 3. Recommended bounded schema

Use `public` tables only where PostgREST access is intended, with RLS enabled on every exposed table. Keep helper functions and internal workflow data in a non-exposed `private` schema where possible. Exact schema placement must be checked against Supabase grants and project configuration.

All tables should use UUID primary keys unless a composite key is materially better. Use `timestamptz` for timestamps. Store normalized usernames separately from display names. Add `created_at` and, where mutable, `updated_at`. Avoid redundant denormalized copies of sensitive profile data.

### 3.1 Identity and profile

**`social_profiles`**
- `user_id uuid primary key references auth.users(id) on delete cascade`
- `username text not null` and a separately stored normalized username with a unique constraint.
- `display_name text not null`
- `bio text` with a strict length limit.
- `avatar_object_key text null`, `cover_object_key text null` (storage object keys, not arbitrary user URLs).
- `profile_visibility text` constrained to `public`, `members`, `private`.
- `discoverable boolean not null default false` or an equivalent explicit discoverability state.
- `allow_follow_requests boolean` / follow policy if private profiles are retained in MVP.
- `status text` constrained to active, suspended or deleted lifecycle states.
- timestamps.

Do not put email, phone, date of birth, billing, auth provider metadata or internal moderation notes in this table. Do not expose raw storage keys to arbitrary clients.

**Design recommendation:** start with public and members-only profile visibility; defer private-profile follow requests unless user research demonstrates the need. If private profiles are included, follow edges need pending/accepted state and all policies must distinguish them.

### 3.2 Social graph

**`social_follows`**
- `follower_id uuid references auth.users(id)`
- `followed_id uuid references auth.users(id)`
- `status text` constrained to pending/accepted if private-profile requests are supported; otherwise accepted only.
- `created_at`, `updated_at`
- unique `(follower_id, followed_id)`; reject self-follow with a check constraint.
- indexes for both directional lookups and feed pagination.

**`social_blocks`**
- `blocker_id uuid references auth.users(id)`
- `blocked_id uuid references auth.users(id)`
- `created_at`
- unique pair; reject self-block.
- indexes on both columns.

**`social_mutes`**
- `muter_id uuid references auth.users(id)`
- `muted_id uuid references auth.users(id)`
- `created_at`
- unique pair; reject self-mute.

Block and mute semantics differ:
- Block is a security/safety relationship and must prevent profile discovery where policy requires, follows, mentions, reactions, comments and messaging eligibility.
- Mute is a personal feed/notification preference and must not be treated as a global access-control grant.

Block insertion should atomically remove or invalidate reciprocal follow edges and pending follow requests. The exact behavior should be implemented in one server-authorized transaction, not as a sequence of browser requests.

### 3.3 Publishing

**`social_posts`**
- `id uuid primary key`
- `author_id uuid references auth.users(id)`
- `community_id uuid null references social_communities(id)`
- `post_type text` constrained to the initially supported types.
- `body text` with a strict length limit and validated rich-text representation if rich text is later enabled.
- `audience text` constrained to `public`, `members`, `followers`, `community`.
- `status text` constrained to draft, published, removed, deleted.
- `published_at timestamptz null`, `created_at`, `updated_at`.
- optional `deleted_at` and moderation state reference as appropriate.

Do not permit `audience='community'` without a valid community and active author membership. Do not accept a client-supplied author ID. For initial MVP, text-only posts materially reduce media and moderation exposure.

A `public` audience means eligible for public-web reading only after a separate anonymous access policy is deliberately approved. During private beta, all social reads should remain authenticated-only even for records labelled public.

**`social_post_attachments`**
- `id uuid primary key`
- `post_id uuid references social_posts(id) on delete cascade`
- `source_kind text` for owned social media or a supported NOVARA product resource.
- `source_resource_id uuid/text` according to the source product's stable ID type.
- `storage_object_key text null` for media uploaded to a private social bucket.
- `alt_text text null`, `position integer`, `created_at`.
- constraints that prevent ambiguous attachment source combinations.

For product resources, store a typed reference and resolve it through a server-side adapter. Do not copy a private Drive object into a public social bucket. The resolver must verify source ownership/access, explicit share intent, audience compatibility, revocation and source lifecycle every time a protected resource is accessed.

For uploaded media, keep the bucket private by default. Use short-lived signed URLs only after post visibility is checked. Validate MIME type by content, file size, dimensions/duration where applicable, and malware/content safety. Never trust filename extensions or browser-provided MIME alone.

### 3.4 Comments, reactions and bookmarks

**`social_comments`**
- `id uuid primary key`
- `post_id uuid references social_posts(id) on delete cascade`
- `author_id uuid references auth.users(id)`
- `parent_comment_id uuid null references social_comments(id)`
- `body text` with a length limit.
- `status text` constrained to published, removed, deleted.
- timestamps.

A comment inherits the post's audience and block rules. Do not add independent comment visibility that can exceed parent visibility. Replies must belong to the same post as their parent comment; enforce through a transaction/constraint trigger or a server-authorized function, and test it.

**`social_reactions`**
- `post_id uuid references social_posts(id) on delete cascade`
- `user_id uuid references auth.users(id)`
- `reaction_type text` constrained to the approved small vocabulary.
- `created_at`
- unique `(post_id,user_id)` for one active reaction per user/post.

**`social_bookmarks`**
- `user_id uuid references auth.users(id)`
- `post_id uuid references social_posts(id) on delete cascade`
- `created_at`
- unique `(user_id,post_id)`.

Bookmarks are private to their owner. A bookmark record must not reveal the saved post to another user. If a post becomes unavailable, bookmark rendering must re-check current visibility and show a safe unavailable state rather than leak cached content.

### 3.5 Communities

**`social_communities`**
- `id uuid primary key`
- `slug text unique`, `name text`, `description text`
- `visibility text` constrained to public, restricted, private.
- `created_by uuid references auth.users(id)`
- `status text` constrained to active, restricted, archived, deleted.
- timestamps.

**`social_community_memberships`**
- `community_id uuid references social_communities(id) on delete cascade`
- `user_id uuid references auth.users(id)`
- `role text` constrained to owner, admin, moderator, member.
- `status text` constrained to pending, active, rejected, left, banned.
- `created_at`, `updated_at`
- unique `(community_id,user_id)`; indexes for user and community membership lookups.

Membership transitions must be controlled:
- Public: user may request/join according to published rules.
- Restricted: membership request requires approval.
- Private: invitation is required; do not reveal private community existence to unrelated users.
- Banned: cannot rejoin or interact unless an authorized appeal/reinstatement changes status.

The initial owner membership must be created atomically with community creation. Do not allow a user to self-assign owner/admin/moderator by inserting or updating their membership row. Role changes must be performed by a narrowly scoped server-side operation that checks current authority and prevents removal of the last active owner.

### 3.6 Trust and safety

**`social_reports`**
- `id uuid primary key`
- `reporter_id uuid references auth.users(id)`
- `target_kind text` and `target_id uuid` (or typed nullable FKs if strict referential integrity is preferred).
- `reason_code text` from a controlled vocabulary.
- `details text null` with length and abuse controls.
- `status text` constrained to submitted, triaged, actioned, dismissed, appealed/closed as appropriate.
- `created_at`, `updated_at`.

A polymorphic target is flexible but weakens referential integrity. Prefer separate nullable FKs with a check constraint ensuring exactly one target, or a target registry with strict foreign keys. Never trust a target ID without resolving its type and visibility.

**`social_moderation_cases`**
- Internal case record with target reference, severity, queue status, assigned reviewer, timestamps and restricted evidence references.
- Keep this in a non-exposed schema or behind narrowly controlled server access.

**`social_moderation_actions`**
- Immutable append-only action history: case, actor, action type, reason code, notes, effective time and expiry where applicable.
- Restrict inserts to authorized moderation operations; ordinary users must not read internal notes or evidence.

**`social_audit_events`**
- Append-only audit record for moderator/admin actions and sensitive state transitions.
- Restrict read access to authorized audit reviewers; no direct client mutation.

Reports should be private to the reporter and authorized moderation personnel. Do not disclose another reporter's identity or internal evidence. A moderation case may include multiple reports for the same target, but report deduplication must not erase separate reporter evidence.

### 3.7 Notifications

**`social_notifications`**
- `id uuid primary key`
- `recipient_id uuid references auth.users(id)`
- `actor_id uuid null references auth.users(id)`
- `event_type text` constrained to known event types.
- `target_kind text`, `target_id uuid/text` (or typed FKs).
- `read_at timestamptz null`, `created_at`.
- optional minimal metadata that contains no copied private post body or sensitive payload.

Recipient can read/update read state only for their own notifications. Inserts should be performed by server-side event handling, not by arbitrary clients. Rendering must re-authorize the target at read time; deleted, blocked or newly private targets should not leak content from stale notification metadata.

Separate mandatory security notifications from optional social notifications and preferences.

## 4. Visibility model and precedence

### 4.1 Content audiences

| Audience | Intended readers | Private beta enforcement |
|---|---|---|
| `public` | Public web, subject to public-profile and product policy | Authenticated users only until anonymous access is explicitly approved |
| `members` | Authenticated NOVARA members | Authenticated users, subject to block and lifecycle rules |
| `followers` | Accepted followers of the author | Accepted follower only, subject to block and lifecycle rules |
| `community` | Active members of the specified community | Active membership and community status required |
| Draft | Author only | Author only; never appears in feed/search |

A public audience does not mean a user can bypass a block. Public visibility is still subject to safety, content status and account restrictions.

### 4.2 Authorization precedence

Evaluate access in this order:

1. Is the target valid, active and not deleted/removed?
2. Is the requester authenticated where the surface requires authentication?
3. Is either party blocked by the other, according to the product's block semantics?
4. Is the author/profile suspended or subject to an access restriction?
5. Does the target's audience permit the requester?
6. If community-scoped, is the requester an active member and is the community active?
7. Is the operation allowed for this role and lifecycle state?

Any failed or indeterminate check denies access. Moderator access is a separate privileged path with explicit case context and audit logging; moderator status must not accidentally grant ordinary feed access to all private content.

### 4.3 Cross-surface consistency

The same authorization contract must be used by:
- Direct profile and post routes.
- Following and community feeds.
- Comment and reaction queries.
- Search, autocomplete and counts.
- Notifications and email/push previews.
- Bookmarks.
- Attachment metadata and signed media URL generation.
- Server-side caches and revalidation.
- Product resource resolvers.

A post hidden on its direct URL must also be absent from feeds, search results, counts, previews and notification payloads. Counts can themselves leak private activity; only aggregate over rows the requester is permitted to observe.

## 5. RLS and grants policy matrix

The table below is a design-level matrix. Exact SQL predicates and helper functions must be reviewed against the final schema before migration.

| Table | Anonymous | Authenticated owner | Other authenticated user | Moderator |
|---|---|---|---|---|
| social_profiles | No access in private beta | Read permitted fields; update own editable fields | Read only if profile visibility allows and no block | No blanket access; case-scoped only |
| social_follows | None | Read own inbound/outbound edges; create/remove own edge through validated operation | No arbitrary edge enumeration; public counts only if policy permits | Case-scoped if needed |
| social_blocks | None | Read/create/delete own block edges | Never read other users' block lists | Case-scoped only |
| social_mutes | None | Read/create/delete own mute edges | No access | No access |
| social_posts | None | Read own rows; create/update/delete own rows within lifecycle | Read only if audience permits, no block, and active status | Case-scoped moderation access |
| social_post_attachments | None | Read/manage own attachment references | Read metadata only when parent post is readable | Case-scoped |
| social_comments | None | Read comments whenever the parent post is visible; mutate own comments only within the allowed lifecycle | Read/create only if parent readable and commenting permitted | Case-scoped |
| social_reactions | None | Read/write own reaction | Read aggregate or permitted identities only; no unrestricted user graph | Case-scoped |
| social_bookmarks | None | Read/write own bookmarks | No access | No access |
| social_communities | None | Create; manage own community according to role | Read discoverable communities; private existence hidden | Case-scoped |
| social_community_memberships | None | Read own membership; request/leave | No arbitrary private member list; role-gated roster | Case-scoped |
| social_reports | None | Create and read own submitted report status only | No access | Assigned/authorized case access |
| social_moderation_cases | None | No access | No access | Restricted, assigned/authorized case access |
| social_moderation_actions | None | No access | No access | Read within authorized case; append through operation |
| social_audit_events | None | No access | No access | Restricted audit reviewer only |
| social_notifications | None | Read/update own read state | No access | No access unless a separate audit reason exists |

### Grant strategy

- Revoke default table privileges from `anon`, `authenticated` and `service_role` where appropriate, then grant only required operations.
- Do not assume RLS alone is sufficient; table/column grants are a separate control plane.
- No direct authenticated INSERT/UPDATE on moderation case/action/audit tables.
- No direct client UPDATE on immutable relationship keys, authorship, role, ownership, audience transitions or moderation state.
- Prefer narrow server-authorized operations for multi-row state transitions.
- Never expose the service-role key to browser code. If server-side service-role access is used, isolate it, authorize before use, and audit it.
- Security-definer helpers, if required to avoid RLS recursion, must use an empty/fixed search path, fully qualified object names, minimal return data, explicit `auth.uid()` checks, revoked PUBLIC/anon execution and narrowly granted execution. Prefer invoker functions when feasible.

## 6. RLS helper and policy design cautions

RLS policies that query the same protected table can recurse. The current workspace migration uses a private security-definer helper for a narrow creator check. Social policies may require helpers for:
- `can_view_profile(viewer_id, profile_user_id)`
- `is_blocked_either_way(user_a, user_b)`
- `can_view_post(viewer_id, post_id)`
- `is_active_community_member(viewer_id, community_id)`
- `can_moderate_case(actor_id, case_id)`

These are logical contracts, not approved function signatures. Do not implement one large generic `can_access_anything()` function. Keep helpers narrowly scoped, stable where safe, deterministic, index-friendly and resistant to policy recursion.

Do not use a SECURITY DEFINER function as a blanket RLS bypass. Audit the function owner, execute grants, search path, row-level filters and possible caller-controlled parameters.

## 7. Transactional operations

The following operations must be atomic and server-authorized:

- **Create community:** create community and first owner membership together.
- **Follow:** validate self-follow, profile status, block edges, privacy/follow policy and existing relationship before insert/update.
- **Block:** create block edge and invalidate reciprocal follows/pending requests atomically; enforce block on all reads and writes.
- **Publish post:** derive author from `auth.uid()`, validate audience/community membership, validate all attachments and write post atomically.
- **Comment/reply:** verify parent visibility, comment permissions, block state and parent/post consistency.
- **Join/request community:** validate community visibility/status and create the correct membership state.
- **Moderation action:** authorize reviewer, lock/update case, append immutable action/audit rows and update target lifecycle in one transaction.
- **Share product resource:** resolve source permissions and create a scoped, revocable share grant; never trust client-supplied audience or source authorization.

Use server actions or route handlers backed by the authenticated Supabase server client and narrowly scoped database functions where multi-step atomicity is required. Validate all inputs with schemas and apply per-user rate limits.

## 8. Indexing and query strategy

Potential indexes (final selection requires query plans and expected volume):
- Profiles: unique normalized username; status/visibility/discoverability lookup.
- Follows: `(follower_id, status, created_at)`, `(followed_id, status, created_at)`.
- Blocks: `(blocker_id, blocked_id)`, plus reverse lookup by `blocked_id`.
- Posts: `(author_id, status, published_at desc, id desc)`; `(community_id, status, published_at desc, id desc)`; feed filters must include audience and status.
- Comments: `(post_id, created_at, id)`; parent lookup.
- Reactions/bookmarks: unique constraints and lookup indexes by post/user.
- Community memberships: `(community_id, status, role)`, `(user_id, status, created_at desc)`.
- Reports/cases: queue indexes on status/severity/created_at and assignment.
- Notifications: `(recipient_id, created_at desc, id desc)`, plus unread partial index if useful.

Use cursor pagination with stable tie-breakers (timestamp plus UUID). Avoid offset pagination for feeds. Do not build a fan-out-on-write feed table for the first slice. Inspect EXPLAIN plans and enforce bounded page sizes.

## 9. Media and cross-product resource security

### Media
- Private bucket by default.
- Storage object key is not an authorization token.
- Check parent post access before generating a signed URL.
- Use short expiry and no permanent public URLs for restricted media.
- Restrict upload type, byte size, image dimensions/video duration and request rate.
- Strip sensitive EXIF metadata where appropriate.
- Quarantine untrusted uploads until validation/scanning and moderation checks pass.
- Define deletion and orphan cleanup; deleting a post must not leave publicly retrievable media.

### Cross-product resources
Define a typed resource adapter per supported product. Each adapter must implement:
- Source lookup by stable identifier.
- Current actor authorization.
- Share eligibility and explicit user intent.
- Audience compatibility.
- Revocation/deletion handling.
- Safe preview metadata.
- Audit event for share creation/revocation.

A social attachment is not a new grant to the source product. A social post's audience may be narrower than source permissions, never broader without an explicit product-approved share mechanism. Workspace and organisation tenant boundaries remain independent.

## 10. Threat model and abuse cases

| Threat | Example | Control |
|---|---|---|
| IDOR | Change post/profile/community UUID in URL | RLS, server authorization and negative tests |
| Cross-tenant leak | Community membership exposes a workspace project | Separate membership domains and resource resolvers |
| Block bypass | Blocked account reacts through direct API or search | Central block predicate on all read/write surfaces |
| Search side channel | Hidden post title appears in autocomplete/counts | Visibility-filtered index and counts |
| Notification leak | Old notification retains private post text after privacy change | Store minimal metadata and re-authorize target at render |
| Signed URL leakage | Public bucket or long-lived URL exposes private media | Private bucket and short-lived authorization-gated URLs |
| Role escalation | Member updates their own membership role | No direct role update; narrow RPC and owner safeguards |
| Moderator abuse | Staff browses private content without case context | Case-scoped access, audit log and least privilege |
| Spam / automation | Mass follow, comment, report or upload | Server-side rate limits, abuse scoring and queue controls |
| Content injection | Malicious HTML/URLs or oversized rich text | Plain text first, output escaping, schema validation and safe URL handling |
| Confused deputy | Server action shares a file based only on supplied ID | Resolve source access using authenticated actor and explicit share grant |
| Race condition | User is blocked while a comment/share is being created | Transactional checks and consistent lock/order strategy |

## 11. Required test matrix

Use pgTAP for database policy and privilege tests, plus application integration tests for server actions and rendering. Test with fixtures representing at least:

- User A: post author and community owner.
- User B: accepted follower and active community member.
- User C: unrelated authenticated user.
- User D: blocked by A or blocking A.
- User E: moderator with an assigned case.
- Anonymous role.
- Suspended/deleted author.
- Public, members-only, followers-only, community and draft content.
- Public, restricted and private communities.

### Minimum negative/positive assertions

1. Anonymous cannot read any social data during private beta.
2. A can read and update only A's editable profile fields.
3. B can read A's follower-only post only while accepted relationship is valid.
4. C cannot read follower-only or community-only content.
5. Non-member cannot read restricted/private community posts or membership rosters.
6. A private community's existence is not exposed to C through search, slug lookup, counts or autocomplete.
7. D cannot discover or interact with A through profiles, feed, search, mentions, comments or reactions.
8. A cannot enumerate another user's block or mute list.
9. A comment cannot be read if its parent post is not readable.
10. A reply cannot reference a comment belonging to a different post.
11. A user cannot react twice to one post or mutate another user's reaction.
12. A user cannot read another user's bookmarks or notifications.
13. A notification cannot leak content after the target becomes private, deleted or blocked.
14. A user cannot self-promote to community owner/moderator or remove the last owner.
15. Community membership does not grant access to workspace/project rows.
16. A product attachment cannot be shared without current source authorization and explicit share intent.
17. Revoked/deleted source resources become unavailable through social attachments.
18. A moderator without an assigned/authorized case cannot read internal case evidence.
19. A moderator action is attributed and immutable in the audit history.
20. Rate limits prevent repeated high-volume operations.
21. Deleted/suspended users and content disappear from all ordinary read surfaces.
22. Column grants prevent changing author IDs, relationship endpoints, membership roles and protected lifecycle fields.
23. Cache and search results respect the same policy as direct database reads.
24. Pagination cannot duplicate or omit records under stable ordering.

Test both allowed and denied paths. A test that only checks rows are hidden in the UI is insufficient.

## 12. Recommended first migration boundary

When separately authorized, split migrations by logical capability and review each independently:

1. Profile and graph primitives.
2. Publishing and comments/reactions.
3. Communities and membership workflow.
4. Reports, moderation and audit.
5. Notifications.
6. Storage policies and product resource adapters.

Each migration must include:
- Exact grants and RLS policies.
- Supporting indexes and constraints.
- Rollback/forward-recovery notes.
- pgTAP tests and migration smoke tests.
- Generated TypeScript database type updates.
- Review of SECURITY DEFINER functions and default privileges.
- Verification against the actual Supabase project identity/environment.

Do not deploy social migrations to the currently connected project until its ownership, environment designation, backup/recovery posture and intended use are confirmed.

## 13. Unresolved design decisions

The following must be explicitly resolved before schema implementation:

1. **Anonymous public access:** should public profiles/posts be readable without signing in at launch, or only by authenticated NOVARA members? Recommendation: authenticated-only private beta; decide anonymous access separately.
2. **Profile privacy:** support private profiles and follow requests in MVP, or start with public/members-only? Recommendation: defer private-profile workflow initially.
3. **Username policy:** allowed characters, reserved names, change frequency, squatting/recovery and impersonation process.
4. **Community membership:** whether public communities allow immediate join or approval by default.
5. **Post lifecycle:** edit window, soft-delete period, moderation evidence retention and permanent deletion schedule.
6. **Moderation operations:** responsible team, operating hours, severity targets, appeals and legal escalation.
7. **Media:** whether any upload is included in first private slice; recommendation is text-only first.
8. **Search:** whether initial search is limited to username/community lookup before full-text indexing.
9. **Notifications:** in-app only in the first slice; email/push requires preference, privacy and delivery design.
10. **Cross-product sharing:** first product adapter and exact resource types; recommendation is no Drive private-file sharing until its authorization contract is audited.
11. **Supabase governance:** project owner, billing controller, environment designation, backups, recovery testing, data terms and region approval.
12. **Data deletion:** account deletion semantics across authored content, reports, audit evidence, legal holds and community ownership transfer.

## 14. Red-team verdict

**CONDITIONAL PASS for detailed design. NOT READY for migration or implementation.**

Strongest risks:
- An incorrect RLS predicate can expose a large volume of private social content.
- Block semantics are difficult to apply consistently across caches, search, feeds and notifications.
- Moderator access can become a privileged privacy bypass without case scoping and audit.
- Social features can create a large permanent trust-and-safety workload.
- Cross-product sharing can bypass tenant boundaries if source resources are copied rather than re-authorized.

The recommended first build is a text-only, authenticated private-beta slice with profiles, follow/block, posts, chronological feed, minimal communities and reporting/moderation. Do not add media, anonymous access, advanced search, DMs or recommendations until the core authorization matrix passes adversarial tests.

## 15. Approval boundary

This document is a technical recommendation for review. It does not approve:
- Database schema migrations or hosted changes.
- Public/anonymous social access.
- Media uploads or new storage spend.
- Moderation staffing commitments.
- Social MVP dates or release.
- Changes to NOVARA Intelligent priorities.

A separate implementation proposal must include the final schema, policy SQL, test suite, rollback plan, environment selection, cost assessment and release gates. Bhigfhavee retains owner approval for material implementation and release decisions.
