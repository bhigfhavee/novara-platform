import { createClient } from "@/lib/supabase/server";
import { IntelligentWorkspace } from "./workspace-view";

type PageProps = {
  searchParams: Promise<{ error?: string; search?: string }>;
};

export default async function IntelligentPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const search = params.search?.trim().slice(0, 120) ?? "";
  const supabase = await createClient();
  let query = supabase
    .from("intelligent_conversations")
    .select("id, title, updated_at")
    .order("updated_at", { ascending: false })
    .limit(20);

  if (search) {
    const escaped = search.replace(/[\\%_]/g, "\\\\$&");
    query = query.ilike("title", `%${escaped}%`);
  }

  const { data, error } = await query;
  return (
    <IntelligentWorkspace
      conversations={data ?? []}
      storageReady={!error}
      error={params.error}
      searchQuery={search}
    />
  );
}
