"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function updateDisplayName(formData: FormData) {
  const displayName = String(formData.get("displayName") ?? "").trim();

  if (
    displayName.length < 2 ||
    displayName.length > 48 ||
    Array.from(displayName).some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)
  ) {
    redirect("/account?error=invalid-name");
  }

  const supabase = await createClient();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) redirect("/login?next=%2Faccount");

  const { error } = await supabase.auth.updateUser({
    data: { display_name: displayName },
  });

  if (error) redirect("/account?error=update-failed");

  revalidatePath("/account");
  revalidatePath("/home");
  redirect("/account?notice=profile-updated");
}
