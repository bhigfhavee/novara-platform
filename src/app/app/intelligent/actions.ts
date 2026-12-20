"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";

export async function createIntelligentConversation(formData: FormData) {
  const title = String(formData.get("title") ?? "New conversation").trim();
  if (title.length > 120) redirect("/intelligent?error=title");

  const supabase = await createClient();
  const user = await getAuthenticatedUser(supabase);
  if (!user) redirect("/login?error=session&next=%2Fapp%2Fintelligent");

  const { data, error } = await supabase
    .from("intelligent_conversations")
    .insert({ owner_id: user.id, title: title || "New conversation" })
    .select("id")
    .single();

  if (error || !data) redirect("/intelligent?error=storage");
  revalidatePath("/intelligent");
  redirect(`/intelligent/${data.id}`);
}
