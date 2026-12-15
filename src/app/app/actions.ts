"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function createWorkspace(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 2 || name.length > 80) redirect("/app?error=workspace-name");
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_workspace", { workspace_name: name });
  if (error) redirect("/app?error=workspace-create");
  revalidatePath("/app");
  redirect("/app");
}

export async function createProject(formData: FormData) {
  const workspaceId = String(formData.get("workspaceId") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(workspaceId) || name.length < 2 || name.length > 100) redirect("/app");

  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !claimsData?.claims?.sub) redirect("/login");

  const { error } = await supabase.from("projects").insert({
    workspace_id: workspaceId, name, created_by: claimsData.claims.sub,
  });
  if (error) redirect(`/app/workspaces/${workspaceId}?error=project-create`);
  revalidatePath(`/app/workspaces/${workspaceId}`);
  redirect(`/app/workspaces/${workspaceId}`);
}
