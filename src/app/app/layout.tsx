import { HubSidebar } from "@/components/hub-sidebar";
import { PlatformShell } from "./platform-shell";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getAuthenticatedUser } from "@/lib/supabase/auth";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export default async function PlatformLayout({ children }: Readonly<{ children: ReactNode }>) {
  if (!isSupabaseConfigured()) redirect("/login?error=configuration");
  const supabase = await createClient();
  const user = await getAuthenticatedUser(supabase);
  if (!user) redirect("/login?error=session&next=%2Fapp");

  return (
    <PlatformShell sidebar={(
      <HubSidebar email={user.email ?? "Signed-in account"} />
    )}>{children}</PlatformShell>
  );
}
