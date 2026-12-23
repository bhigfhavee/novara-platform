"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import { CONVERSATION_ID_PATTERN, validateConversationTitle } from "@/lib/ai/conversation-title";

export async function createIntelligentConversation(formData: FormData) {
  const title = String(formData.get("title") ?? "New conversation").trim();
  if (title.length > 120) redirect("/app/intelligent?error=title");

  const supabase = await createClient();
  const user = await getAuthenticatedUser(supabase);
  if (!user) redirect("/login?error=session&next=%2Fapp%2Fintelligent");

  const { data, error } = await supabase
    .from("intelligent_conversations")
    .insert({ owner_id: user.id, title: title || "New conversation" })
    .select("id")
    .single();

  if (error || !data) redirect("/app/intelligent?error=storage");
  revalidatePath("/app/intelligent");
  redirect(`/app/intelligent/${data.id}`);
}

export async function renameIntelligentConversation(formData: FormData) {
  const id = String(formData.get("conversationId") ?? "");
  if (!CONVERSATION_ID_PATTERN.test(id)) redirect("/app/intelligent?error=rename");
  const title = validateConversationTitle(String(formData.get("title") ?? ""));
  const destination = `/app/intelligent/${id}`;
  if (!title) redirect(`${destination}?error=invalid-title`);

  const supabase = await createClient();
  const user = await getAuthenticatedUser(supabase);
  if (!user) redirect("/login?error=session&next=%2Fapp%2Fintelligent");

  const { data, error } = await supabase.from("intelligent_conversations")
    .update({ title }).eq("id", id).eq("owner_id", user.id).select("id").maybeSingle();
  if (error || !data) redirect(`${destination}?error=rename-failed`);
  revalidatePath("/app/intelligent", "layout");
  redirect(destination);
}

export async function deleteIntelligentConversation(formData: FormData) {
  const id = String(formData.get("conversationId") ?? "");
  if (!CONVERSATION_ID_PATTERN.test(id)) redirect("/app/intelligent?error=delete");
  const destination = `/app/intelligent/${id}`;
  if (formData.get("confirmDelete") !== "yes") redirect(`${destination}?error=delete-confirmation`);
  const supabase = await createClient();
  const user = await getAuthenticatedUser(supabase);
  if (!user) redirect("/login?error=session&next=%2Fapp%2Fintelligent");
  const {data,error} = await supabase.from("intelligent_conversations").delete().eq("id",id).eq("owner_id",user.id).select("id").maybeSingle();
  if (error?.message === "conversation_generation_active") redirect(`${destination}?error=delete-active`);
  if (error || !data) redirect(`${destination}?error=delete-failed`);
  revalidatePath("/app/intelligent","layout");
  redirect("/app/intelligent");
}
