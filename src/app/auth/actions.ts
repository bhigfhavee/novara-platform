"use server";

import { isAuthOriginAllowed } from "@/lib/supabase/environment";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

// Never derive a callback from a request Host header.
function callbackUrl(recovery = false) {
  try {
    const site = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "");
    if (!isAuthOriginAllowed(site.origin)) return null;
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(site.hostname);
    if (site.username || site.password || site.search || site.hash || site.pathname !== "/") return null;
    if (site.protocol !== "https:" && !(local && site.protocol === "http:")) return null;
    return new URL(recovery ? "/auth/callback?flow=recovery" : "/auth/callback", site).toString();
  } catch {
    return null;
  }
}

function readCredentials(formData: FormData, errorPath: "/login" | "/signup") {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) redirect(`${errorPath}?error=invalid-email`);
  if (password.length < 8 || password.length > 128) redirect(`${errorPath}?error=invalid-password`);
  return { email, password };
}

type LoginDestination = "/home" | "/app" | "/app/intelligent" | "/account";

function readLoginDestination(formData: FormData): LoginDestination {
  const requested = formData.get("next");
  if (requested === "/account" || requested === "/app/intelligent" || requested === "/app" || requested === "/home") return requested;
  return "/home";
}

function destinationQuery(destination: LoginDestination) {
  if (destination === "/account") return "&next=%2Faccount";
  if (destination === "/home") return "&next=%2Fhome";
  if (destination === "/app") return "&next=%2Fapp";
  return "&next=%2Fapp%2Fintelligent";
}

export async function signIn(formData: FormData) {
  if (!isSupabaseConfigured()) redirect("/login?error=configuration");
  const { email, password } = readCredentials(formData, "/login");
  const destination = readLoginDestination(formData);
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error?.code === "email_not_confirmed") redirect(`/login?error=email-not-confirmed${destinationQuery(destination)}`);
  if (error?.code === "invalid_credentials") redirect(`/login?error=credentials${destinationQuery(destination)}`);
  if (error) redirect(`/login?error=authentication${destinationQuery(destination)}`);
  revalidatePath("/", "layout");
  redirect(destination);
}

export async function signUp(formData: FormData) {
  const emailRedirectTo = callbackUrl();
  if (!isSupabaseConfigured() || !emailRedirectTo) redirect("/signup?error=configuration");
  const { email, password } = readCredentials(formData, "/signup");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo } });
  if (error?.code === "over_email_send_rate_limit") redirect("/signup?error=rate-limit");
  if (error) redirect("/signup?error=signup");
  if (!data.session) redirect("/login?notice=confirm-email&next=%2Fhome");
  revalidatePath("/", "layout");
  redirect("/home");
}

export async function signOut() {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  revalidatePath("/", "layout");
  redirect("/login");
}

export async function resendConfirmation(formData: FormData) {
  const emailRedirectTo = callbackUrl();
  if (!isSupabaseConfigured() || !emailRedirectTo) redirect("/login?error=configuration");
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) redirect("/login?error=invalid-email");

  const supabase = await createClient();
  const { error } = await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo } });

  if (error?.code === "over_email_send_rate_limit") redirect("/login?notice=resend-limited&next=%2Fhome");
  redirect("/login?notice=resend&next=%2Fhome");
}

export async function sendPasswordReset(formData: FormData) {
  const redirectTo = callbackUrl(true);
  if (!isSupabaseConfigured() || !redirectTo) {
    redirect("/forgot-password?error=configuration");
  }
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    redirect("/forgot-password?error=invalid-email");
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
  if (error?.code === "over_email_send_rate_limit") redirect("/forgot-password?notice=rate-limit");
  if (error) console.warn("novara_recovery_delivery_unconfirmed");
  // Do not reveal whether the email address belongs to an account.
  redirect("/forgot-password?notice=sent");
}

export async function updatePassword(formData: FormData) {
  const password = String(formData.get("password") ?? "");
  if (password.length < 8 || password.length > 128) {
    redirect("/reset-password?error=invalid-password");
  }
  if (!isSupabaseConfigured()) redirect("/login?error=configuration");
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login?error=callback");
  const { error } = await supabase.auth.updateUser({ password });
  if (error) redirect("/reset-password?error=update");
  redirect("/login?notice=password-updated");
}
