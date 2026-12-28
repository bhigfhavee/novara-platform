import { BrandLockup } from "@/components/brand";
import Link from "next/link";
import { sendPasswordReset } from "@/app/auth/actions";

type ForgotPasswordProps = { searchParams: Promise<{ error?: string; notice?: string }> };

export default async function ForgotPasswordPage({ searchParams }: ForgotPasswordProps) {
  const params = await searchParams;
  const error = params.error === "invalid-email"
    ? "Enter a valid email address."
    : params.error === "configuration"
      ? "Password recovery is not configured yet. Please contact support."
      : params.notice === "rate-limit" || params.error === "rate-limit"
        ? "A reset email was requested recently. Wait a minute before trying again."
        : undefined;
  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="forgot-title">
        <Link className="wordmark" href="/"><BrandLockup /></Link>
        <p className="eyebrow">ACCOUNT RECOVERY</p>
        <h1 id="forgot-title">Reset your password.</h1>
        <p className="auth-copy">Enter your account email and we will send a secure password-reset link if an account matches.</p>
        {error ? <p className="form-message form-error" role="alert">{error}</p> : null}
        {params.notice === "sent" ? <p className="form-message" role="status">Check your inbox and spam folder for a reset link if you have an account. Delivery may take a few minutes.</p> : null}
        <form action={sendPasswordReset} className="auth-form">
          <label htmlFor="email">Email address</label>
          <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} />
          <button className="primary-button" type="submit">Send reset link</button>
        </form>
        <p className="auth-switch"><Link href="/login">Return to sign in</Link></p>
      </section>
    </main>
  );
}
