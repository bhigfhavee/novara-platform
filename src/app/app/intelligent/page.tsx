import { createClient } from "@/lib/supabase/server";
import { IntelligentWorkspace } from "./workspace-view";

type PageProps = {
  searchParams: Promise<{ error?: string }>;
};

export default async function IntelligentPage({ searchParams }: PageProps) {
  const [{ error: queryError, data }, params] = await Promise.all([
    (async () => {
      const supabase = await createClient();
      return supabase
        .from("intelligent_conversations")
        .select("id, title, updated_at")
        .order("updated_at", { ascending: false })
        .limit(20);
    })(),
    searchParams,
  ]);

  return (
    <IntelligentWorkspace
      conversations={data ?? []}
      storageReady={!queryError}
      error={params.error}
    />
  );
}
