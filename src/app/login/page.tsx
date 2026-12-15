import Link from "next/link";
import { redirect } from "next/navigation";
import { signIn } from "@/app/auth/actions";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

type LoginPageProps = { searchParams: Promise<{ error?: string; notice?: string }> };
const errors: Record<string, string> = {
  configuration: "Authentication is not configured yet. Add the Supabase project URL, publishable key, and site URL.",
  "invalid-email": "Enter a valid email address.",
  "invalid-password": "Password must contain between 8 and 128 characters.",
  credentials: "The email or password is incorrect.",
  callback: "The email confirmation link could not be verified. Request a new confirmation email.",
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    if (data?.claims) redirect("/app");
  }
  const error = params.error ? errors[params.error] : undefined;

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="login-title">
        <Link className="wordmark" href="/">NOVARA<span>.</span></Link>
        <p className="eyebrow">YOUR WORKSPACE STARTS HERE</p>
        <h1 id="login-title">Welcome back.</h1>
        <p className="auth-copy">Sign in to continue to NOVARA Hub.</p>
        {error ? <p className="form-message form-error" role="alert">{error}</p> : null}
        {params.notice === "confirm-email" ? <p className="form-message" role="status">Check your email to confirm your account, then sign in.</p> : null}
        <form action={signIn} className="auth-form">
          <label htmlFor="email">Email address</label>
          <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} />
          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required minLength={8} maxLength={128} />
          <button className="primary-button" type="submit">Sign in</button>
        </form>
        <p className="auth-switch">New to NOVARA? <Link href="/signup">Create an account</Link></p>
      </section>
    </main>
  );
}
