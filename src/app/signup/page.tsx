import { BrandLockup } from "@/components/brand";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signUp } from "@/app/auth/actions";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

type SignupPageProps = { searchParams: Promise<{ error?: string }> };

export default async function SignupPage({ searchParams }: SignupPageProps) {
  const params = await searchParams;
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    if (data?.claims) redirect("/app");
  }

  const errorMessages: Record<string, string> = {
    configuration: "Registration is temporarily unavailable. Please try again later.",
    "invalid-email": "Enter a valid email address.",
    "invalid-password": "Password must contain between 8 and 128 characters.",
    signup: "We could not create your account. Check the details or try again later.",
    "rate-limit": "A confirmation email was sent recently. Wait a minute before trying again.",
  };

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="signup-title">
        <Link className="wordmark" href="/"><BrandLockup /></Link>
        <p className="eyebrow">A BETTER WAY TO WORK</p>
        <h1 id="signup-title">Create your account.</h1>
        <p className="auth-copy">Start with your personal NOVARA workspace. You will need to confirm your email address before signing in. Noxaya preview access requires an invitation.</p>
        {params.error && errorMessages[params.error] ? <p className="form-message form-error" role="alert">{errorMessages[params.error]}</p> : null}
        <form action={signUp} className="auth-form">
          <label htmlFor="email">Email address</label>
          <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} />
          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={128} />
          <button className="primary-button" type="submit">Create account</button>
        </form>
        <p className="auth-switch">Already registered? <Link href="/login">Sign in</Link></p>
      </section>
    </main>
  );
}
