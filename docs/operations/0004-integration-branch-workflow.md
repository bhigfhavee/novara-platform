# Integration branch workflow

Date: 2026-12-21. Development direction approved by JAYJAYTGG under delegated authority. Production release is not approved.

- main: stable releases only, with owner approval.
- develop: integration baseline. New feature, fix and docs branches start here and enter through reviewed pull requests with passing application and database checks.
- Preserve legacy branches until patch equivalence, unique changes and deployment dependencies have been reviewed. No force pushes or unreviewed merges.
- CI now validates develop and runs the committed migration chain in an isolated database; legacy triggers remain during transition. Runs 50687370839, 50687370827, 50692526091 and 50692526082 passed.
- The restored original social documents describe their historical baseline and proposed architecture, not current operational functionality. The zero-spend policy remains a proposal; no new expenditure is authorized.
- Branch protection, old PR retirement, credential configuration and deployment checks remain open. CI success alone is not release approval.
- Hosted social profiles and AI generation on develop are disabled pending applicable migration and provider validation. Never widen secret scope simply to make a preview work.

## Hosted database testing boundary
Development uses isolated local/CI databases for migration and RLS tests. The existing hosted database may receive reviewed non-destructive migrations after validation and drift checks; it must not be reset or treated as disposable. Feature flags remain disabled until hosted verification. AI provider configuration and activation are delegated to Bhigfhavee; no credentials or generation flags changed by this batch.
