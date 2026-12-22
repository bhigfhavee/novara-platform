import Link from "next/link";
import { socialProfilesEnabled } from "@/lib/social/profile";
import { ThemeControl } from "@/components/theme-control";

export default function SettingsPage() {
  return (
    <div className="dashboard-content settings-page">
      <div className="breadcrumb">
        <Link href="/home">NOVARA Hub</Link>
        <span aria-hidden="true"> / </span>
        <span>Settings</span>
      </div>

      <header className="page-heading">
        <div>
          <p className="eyebrow">NOVARA HUB / PREFERENCES</p>
          <h1>Settings</h1>
          <p className="page-description">Manage your platform preferences and account access.</p>
        </div>
      </header>

      <section className="settings-section" aria-labelledby="settings-appearance-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">PREFERENCES</p>
            <h2 id="settings-appearance-title">Appearance</h2>
          </div>
          <p className="section-copy">Choose how NOVARA looks across the platform.</p>
        </div>
        <div className="settings-panel settings-appearance-panel">
          <div>
            <h3>Theme</h3>
            <p>Use your device preference or select a theme.</p>
          </div>
          <ThemeControl />
        </div>
      </section>

      <section className="settings-section" aria-labelledby="settings-account-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">YOUR ACCOUNT</p>
            <h2 id="settings-account-title">Profile and account details</h2>
          </div>
          <p className="section-copy">Manage your personal information and sign-in email.</p>
        </div>
        <div className="settings-panel settings-link-panel">
          <div>
            <h3>Account information</h3>
            <p>Update your display name and review your account details.</p>
          </div>
          <Link className="secondary-button settings-action" href="/account">
            Open account <span aria-hidden="true">→</span>
          </Link>
        </div>
        {socialProfilesEnabled() ? <div className="settings-panel settings-link-panel"><div><h3>Social profile</h3><p>Manage your optional private username and profile.</p></div><Link className="secondary-button settings-action" href="/app/profile">Manage profile</Link></div> : null}
      </section>

      <section className="settings-section" aria-labelledby="settings-security-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">SECURITY</p>
            <h2 id="settings-security-title">Password and access</h2>
          </div>
          <p className="section-copy">Manage the password used to access your NOVARA account.</p>
        </div>
        <div className="settings-panel settings-link-panel">
          <div>
            <h3>Password recovery</h3>
            <p>Request a secure password-reset link sent to your account email.</p>
          </div>
          <Link className="secondary-button settings-action" href="/forgot-password">
            Reset password <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>

      <p className="page-back-link"><Link href="/home">Back to Hub overview</Link></p>
    </div>
  );
}
