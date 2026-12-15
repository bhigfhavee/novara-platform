# NOVARA authentication and account-security posture

- **Status:** Engineering assessment; not a production security certification.
- **Last reviewed:** 2026-12-15
- **Supabase project:** `novara` (EU West, PostgreSQL 17).
- **Authority:** Bhigfhavee approves material product, plan and release decisions.

## Verified application controls

- Email/password sign-in and sign-up use Supabase Auth.
- Signup confirmation and password-reset flows are implemented in the application.
- Password reset responses do not disclose whether an email belongs to an account.
- Private `/home`, `/app` and `/account` routes verify the server-side user and fail closed.
- Session resolution uses verified claims with an authoritative `getUser()` fallback in the shared Hub guard.
- Server actions derive the account from the current session; they do not accept a caller-supplied user ID for profile updates.
- Account display names are stored in user-editable Auth metadata and are presentation-only. They must never be used for authorization, membership, billing entitlements or tenant isolation.
- Hub database tables have RLS enabled and least-privilege grants. Authenticated users cannot update ownership/tenant keys or directly mutate workspace membership records.

## Outstanding controls

| Severity | Control | Current evidence / action |
|---|---|---|
| HIGH | Leaked-password protection | Supabase Security Advisor reports this disabled. Supabase documents HaveIBeenPwned-backed protection as available on Pro and above. The connected organization is on the Free plan. Enabling it therefore requires an owner-approved plan decision or a separately reviewed alternative. |
| HIGH | Supabase-managed default privileges | Existing Hub tables are hardened. The remaining broad defaults granted by `supabase_admin` could not be changed with the connected role; PostgreSQL rejected the attempt. Do not escalate role membership or bypass the platform restriction. Seek a supported Supabase path or treat as a platform-managed residual risk. |
| MEDIUM | Hosted session behaviour | Application-level tests and successful Auth service events are not a substitute for browser verification of login, refresh, logout, recovery and protected-route behaviour on the hosted preview. |
| MEDIUM | MFA and Auth policy | Hosted MFA enforcement, password complexity, reauthentication requirements, session lifetime and rate-limit configuration have not been independently verified through the dashboard. |
| MEDIUM | Email delivery | The app has confirmation and recovery flows, but production SMTP deliverability, domain authentication and operational rate limits still need validation. |
| MEDIUM | Account lifecycle | Account deletion, data export and retention rules are not yet implemented or approved. Do not offer account deletion until dependent data handling is designed. |

## Operational boundary

The connected Supabase integration exposes database and project operations but does not expose the hosted Auth configuration controls needed to change the above dashboard settings. No claim is made that those controls were changed.

The Vercel account and deployment configuration are outside the current authorization boundary. Hosted preview verification and deployment configuration remain pending.

## Release gate

Do not label NOVARA production-ready until the HIGH findings are resolved or explicitly accepted by the owner, the MEDIUM controls are verified, and private end-to-end tests cover signup, confirmation, login, refresh, logout, password recovery and tenant-isolation negative cases.

## References

- Supabase, [Password security](https://supabase.com/docs/guides/auth/password-security) — password strength and leaked-password protection.
- Supabase, [Server-side Auth](https://supabase.com/docs/guides/auth/server-side) — server-side session verification.
- Supabase, [Securing your data](https://supabase.com/docs/guides/database/secure-data) — RLS and least-privilege Data API access.
