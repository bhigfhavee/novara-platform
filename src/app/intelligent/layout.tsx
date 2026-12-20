import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getAuthenticatedUser } from "@/lib/supabase/auth";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { IntelligentProductShell } from "./intelligent-product-shell";

export default async function IntelligentLayout({ children }: Readonly<{ children: ReactNode }>) {
  if (!isSupabaseConfigured()) redirect("/login?error=configuration&next=%2Fintelligent");

  const supabase = await createClient();
  const user = await getAuthenticatedUser(supabase);
  if (!user) redirect("/login?error=session&next=%2Fintelligent");

  const { data } = await supabase
    .from("intelligent_conversations")
    .select("id, title, updated_at")
    .order("updated_at", { ascending: false })
    .limit(30);

  return (
    <IntelligentProductShell
      accountLabel={user.email ?? "Signed-in account"}
      conversations={data ?? []}
    >
      {children}
    </IntelligentProductShell>
  );
}
