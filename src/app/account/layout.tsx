import { HubSidebar } from "@/components/hub-sidebar";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getAuthenticatedUser } from "@/lib/supabase/auth";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export default async function AccountLayout({ children }: Readonly<{ children: ReactNode }>) {
  if (!isSupabaseConfigured()) redirect("/login?error=configuration&next=%2Faccount");

  const supabase = await createClient();
  const user = await getAuthenticatedUser(supabase);
  if (!user) redirect("/login?error=session&next=%2Faccount");

  return (
    <div className="platform-shell">
      <HubSidebar email={user.email ?? "Signed-in account"} active="account" />
      <main className="platform-main">{children}</main>
    </div>
  );
}
