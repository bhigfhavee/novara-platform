import Link from "next/link";
import { redirect } from "next/navigation";
import { updateDisplayName } from "./actions";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type AccountPageProps = {
  searchParams: Promise<{ error?: string; notice?: string }>;
};

function formatDate(value: string | undefined) {
  if (!value) return "Unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unavailable";
  return new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "UTC" }).format(date);
}

export default async function AccountPage({ searchParams }: AccountPageProps) {
  const supabase = await createClient();
  const [{ data, error }, query] = await Promise.all([
    supabase.auth.getUser(),
    searchParams,
  ]);

  if (error || !data.user) redirect("/login?next=%2Faccount");

  const user = data.user;
  const displayName = typeof user.user_metadata?.display_name === "string"
    ? user.user_metadata.display_name
    : "";

  return (
    <div className="dashboard-content account-page">
      <div className="breadcrumb"><Link href="/home">NOVARA Hub</Link><span aria-hidden="true"> / </span><span>Account</span></div>
      <header className="page-heading">
        <div>
          <p className="eyebrow">PERSONAL SETTINGS</p>
          <h1>Your account</h1>
          <p className="page-description">Manage your profile details and account access.</p>
        </div>
      </header>

      {query.notice === "profile-updated" ? (
        <p className="form-message" role="status">Your profile has been updated.</p>
      ) : null}
      {query.error === "invalid-name" ? (
        <p className="form-message form-error" role="alert">Enter a display name between 2 and 48 characters.</p>
      ) : null}
      {query.error === "update-failed" ? (
        <p className="form-message form-error" role="alert">Your profile could not be updated. Please try again.</p>
      ) : null}

      <section className="account-panel" aria-labelledby="profile-title">
        <div className="section-heading">
          <div><p className="eyebrow">PROFILE</p><h2 id="profile-title">Personal information</h2></div>
          <p className="section-copy">Your display name appears in your NOVARA experience.</p>
        </div>
        <form action={updateDisplayName} className="account-form">
          <div className="account-field">
            <label htmlFor="displayName">Display name</label>
            <input id="displayName" name="displayName" type="text" defaultValue={displayName} minLength={2} maxLength={48} autoComplete="nickname" required />
            <p>Used for display only. It does not grant permissions or change account access.</p>
          </div>
          <div className="account-field">
            <label htmlFor="accountEmail">Email address</label>
            <input id="accountEmail" type="email" value={user.email ?? ""} readOnly />
            <p>Your sign-in email is managed by the authentication service.</p>
          </div>
          <button className="primary-button" type="submit">Save profile</button>
        </form>
      </section>

      <section className="account-panel" aria-labelledby="security-title">
        <div className="section-heading">
          <div><p className="eyebrow">SECURITY</p><h2 id="security-title">Account access</h2></div>
          <p className="section-copy">Keep your sign-in credentials current and secure.</p>
        </div>
        <div className="account-security-row">
          <div><strong>Password</strong><p>Request a secure password-reset link sent to your account email.</p></div>
          <Link className="secondary-button account-reset-link" href="/forgot-password">Reset password</Link>
        </div>
        <div className="account-security-row">
          <div><strong>Account created</strong><p>{formatDate(user.created_at)}</p></div>
        </div>
      </section>

      <p className="page-back-link"><Link href="/home">Back to Hub overview</Link></p>
    </div>
  );
}
