"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function readName(formData: FormData, field: string, maxLength: number) {
  return String(formData.get(field) ?? "").trim().slice(0, maxLength + 1);
}

export async function createWorkspace(formData: FormData) {
  const name = readName(formData, "name", 80);
  if (name.length < 2 || name.length > 80) redirect("/app/workspaces?error=workspace-name");
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_workspace", { workspace_name: name });
  if (error) redirect("/app/workspaces?error=workspace-create");
  revalidatePath("/app");
  revalidatePath("/home");
  revalidatePath("/app/workspaces");
  redirect("/app/workspaces");
}

export async function renameWorkspace(formData: FormData) {
  const workspaceId = String(formData.get("workspaceId") ?? "");
  const name = readName(formData, "name", 80);
  if (!UUID_PATTERN.test(workspaceId)) redirect("/app/workspaces?error=workspace-update");
  if (name.length < 2 || name.length > 80) {
    redirect(`/app/workspaces/${workspaceId}?error=workspace-update`);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.from("workspaces")
    .update({ name, updated_at: new Date().toISOString() })
    .eq("id", workspaceId)
    .select("id")
    .maybeSingle();

  if (error || !data) redirect(`/app/workspaces/${workspaceId}?error=workspace-update`);
  revalidatePath("/home");
  revalidatePath("/app/workspaces");
  revalidatePath(`/app/workspaces/${workspaceId}`);
  redirect(`/app/workspaces/${workspaceId}?notice=workspace-updated`);
}

export async function createProject(formData: FormData) {
  const workspaceId = String(formData.get("workspaceId") ?? "");
  const name = readName(formData, "name", 100);
  if (!UUID_PATTERN.test(workspaceId) || name.length < 2 || name.length > 100) redirect("/app");

  const supabase = await createClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || typeof claimsData?.claims?.sub !== "string") redirect("/login");

  const { error } = await supabase.from("projects").insert({
    workspace_id: workspaceId,
    name,
    created_by: claimsData.claims.sub,
  });
  if (error) redirect(`/app/workspaces/${workspaceId}?error=project-create`);
  revalidatePath(`/app/workspaces/${workspaceId}`);
  redirect(`/app/workspaces/${workspaceId}`);
}

export async function renameProject(formData: FormData) {
  const workspaceId = String(formData.get("workspaceId") ?? "");
  const projectId = String(formData.get("projectId") ?? "");
  const name = readName(formData, "name", 100);
  if (!UUID_PATTERN.test(workspaceId) || !UUID_PATTERN.test(projectId)) {
    redirect("/app/workspaces?error=project-update");
  }
  if (name.length < 2 || name.length > 100) {
    redirect(`/app/workspaces/${workspaceId}?error=project-update`);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.from("projects")
    .update({ name, updated_at: new Date().toISOString() })
    .eq("id", projectId)
    .eq("workspace_id", workspaceId)
    .select("id")
    .maybeSingle();

  if (error || !data) redirect(`/app/workspaces/${workspaceId}?error=project-update`);
  revalidatePath(`/app/workspaces/${workspaceId}`);
  revalidatePath("/home");
  redirect(`/app/workspaces/${workspaceId}?notice=project-updated`);
}
