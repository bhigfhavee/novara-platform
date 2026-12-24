import { BrandLockup } from "@/components/brand";
import Link from "next/link";
import { redirect } from "next/navigation";
import { resendConfirmation, signIn } from "@/app/auth/actions";
import { getAuthenticatedUser } from "@/lib/supabase/auth";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

type LoginPageProps = { searchParams: Promise<{ error?: string; notice?: string; next?: string }> };
const errors: Record<string, string> = {
  configuration: "Authentication is not configured yet. Add the Supabase project URL, publishable key, and site URL.",
  session: "We couldn't verify your saved session. Sign in again. If this keeps happening, the hosted authentication configuration needs review.",
  "invalid-email": "Enter a valid email address.",
  "invalid-password": "Password must contain between 8 and 128 characters.",
  credentials: "The email or password is incorrect. If you have forgotten your password, use the reset link below.",
  "email-not-confirmed": "Your email address has not been confirmed yet. Check your inbox for the confirmation link, or request another one below.",
  authentication: "We could not sign you in right now. Please try again in a moment.",
  callback: "The email confirmation link could not be verified. Request a new confirmation email.",
};

type LoginDestination = "/home" | "/app" | "/app/intelligent" | "/account";
function safeDestination(value?: string): LoginDestination {
  if (value === "/account" || value === "/app/intelligent" || value === "/app" || value === "/home") return value;
  return "/home";
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const nextPath = safeDestination(params.next);

  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const user = await getAuthenticatedUser(supabase);
    if (user) redirect(nextPath);
  }
  const error = params.error ? errors[params.error] : undefined;

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="login-title">
        <Link className="wordmark" href="/"><BrandLockup /></Link>
        <p className="eyebrow">YOUR WORKSPACE STARTS HERE</p>
        <h1 id="login-title">Welcome back.</h1>
        <p className="auth-copy">Sign in to continue to NOVARA Hub.</p>
        {error ? <p className="form-message form-error" role="alert">{error}</p> : null}
        {params.notice === "confirm-email" ? <p className="form-message" role="status">Your account has been created. Confirm your email address before signing in. If the message is missing, you can request another confirmation email below.</p> : null}
        {params.notice === "resend" ? <p className="form-message" role="status">If an unconfirmed account exists for that address, a confirmation email has been sent.</p> : null}
        {params.notice === "resend-limited" ? <p className="form-message" role="status">A confirmation email was requested recently. Please wait a minute before trying again.</p> : null}
        {params.notice === "password-updated" ? <p className="form-message" role="status">Your password has been updated. Sign in with your new password.</p> : null}
        <form action={signIn} className="auth-form">
          <input type="hidden" name="next" value={nextPath} />
          <label htmlFor="email">Email address</label>
          <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} />
          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required minLength={8} maxLength={128} />
          <button className="primary-button" type="submit">Sign in</button>
        </form>
        <p className="auth-switch"><Link href="/forgot-password">Forgot your password?</Link></p>
        {(params.notice === "confirm-email" || params.error === "email-not-confirmed" || params.notice === "resend" || params.notice === "resend-limited") ? (
          <form action={resendConfirmation} className="auth-form resend-form">
            <label htmlFor="resend-email">Email address for confirmation</label>
            <input id="resend-email" name="email" type="email" autoComplete="email" required maxLength={254} />
            <button className="secondary-button" type="submit">Resend confirmation email</button>
          </form>
        ) : null}
        <p className="auth-switch">New to NOVARA? <Link href="/signup">Create an account</Link></p>
      </section>
    </main>
  );
}
