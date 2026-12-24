import { BrandLockup } from "@/components/brand";
import Link from "next/link";
import { redirect } from "next/navigation";
import { updatePassword } from "@/app/auth/actions";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

type ResetPasswordProps = { searchParams: Promise<{ error?: string }> };

export default async function ResetPasswordPage({ searchParams }: ResetPasswordProps) {
  const params = await searchParams;
  if (!isSupabaseConfigured()) redirect("/login?error=configuration");
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login?error=callback");
  const error = params.error === "invalid-password"
    ? "Password must contain between 8 and 128 characters."
    : params.error === "update"
      ? "We could not update your password. Request a fresh reset link and try again."
      : undefined;
  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="reset-title">
        <Link className="wordmark" href="/"><BrandLockup /></Link>
        <p className="eyebrow">SECURE ACCOUNT ACCESS</p>
        <h1 id="reset-title">Choose a new password.</h1>
        <p className="auth-copy">Use at least 8 characters. After saving, sign in with your new password.</p>
        {error ? <p className="form-message form-error" role="alert">{error}</p> : null}
        <form action={updatePassword} className="auth-form">
          <label htmlFor="password">New password</label>
          <input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={128} />
          <button className="primary-button" type="submit">Update password</button>
        </form>
      </section>
    </main>
  );
}
