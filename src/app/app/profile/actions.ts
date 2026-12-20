"use server";

import { redirect, notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { socialProfilesEnabled, normalizeUsername, validateProfileDetails } from "@/lib/social/profile";

async function authenticatedProfileClient() {
  if (!socialProfilesEnabled()) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) redirect("/login?next=%2Fapp%2Fprofile");
  return { supabase, userId: data.user.id };
}
function profileError(code: string): never { redirect(`/app/profile?error=${code}`); }
function profileSuccess(notice: string): never {
  revalidatePath("/app/profile");
  redirect(`/app/profile?notice=${notice}`);
}
function details(formData: FormData) {
  const result = validateProfileDetails(String(formData.get("displayName") ?? ""), String(formData.get("bio") ?? ""));
  if (!result) profileError("invalid-details");
  return result;
}
export async function createSocialProfile(formData: FormData) {
  const { supabase } = await authenticatedProfileClient();
  const username = normalizeUsername(String(formData.get("username") ?? ""));
  if (!username) profileError("invalid-username");
  const { error } = await supabase.from("social_profiles").insert({ username, ...details(formData) });
  if (error) profileError(error.code === "23505" ? "unavailable-username" : "save-failed");
  profileSuccess("created");
}
export async function updateSocialProfile(formData: FormData) {
  const { supabase, userId } = await authenticatedProfileClient();
  const { error, data } = await supabase.from("social_profiles").update(details(formData)).eq("user_id", userId).select("username").maybeSingle();
  if (error || !data) profileError("save-failed");
  profileSuccess("updated");
}
export async function deleteSocialProfile(formData: FormData) {
  const { supabase, userId } = await authenticatedProfileClient();
  if (formData.get("confirm") !== "yes") profileError("confirm-delete");
  const { error, data } = await supabase.from("social_profiles").delete().eq("user_id", userId).select("username").maybeSingle();
  if (error || !data) profileError("save-failed");
  profileSuccess("deleted");
}
