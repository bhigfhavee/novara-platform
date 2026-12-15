"use server";

import { redirect } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

function readCredentials(formData: FormData, errorPath: "/login" | "/signup") {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) redirect(`${errorPath}?error=invalid-email`);
  if (password.length < 8 || password.length > 128) redirect(`${errorPath}?error=invalid-password`);
  return { email, password };
}

export async function signIn(formData: FormData) {
  if (!isSupabaseConfigured()) redirect("/login?error=configuration");
  const { email, password } = readCredentials(formData, "/login");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect("/login?error=credentials");
  redirect("/app");
}

export async function signUp(formData: FormData) {
  if (!isSupabaseConfigured() || !process.env.NEXT_PUBLIC_SITE_URL) redirect("/signup?error=configuration");
  const { email, password } = readCredentials(formData, "/signup");
  const supabase = await createClient();
  const emailRedirectTo = new URL("/auth/callback?next=/app", process.env.NEXT_PUBLIC_SITE_URL).toString();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo },
  });
  if (error) redirect("/signup?error=signup");
  if (!data.session) redirect("/login?notice=confirm-email");
  redirect("/app");
}

export async function signOut() {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/login");
}
