import { HubSidebar } from "@/components/hub-sidebar";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getAuthenticatedUser } from "@/lib/supabase/auth";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import styles from "./home.module.css";

export default async function HomeLayout({ children }: Readonly<{ children: ReactNode }>) {
  if (!isSupabaseConfigured()) redirect("/login?error=configuration&next=%2Fhome");

  const supabase = await createClient();
  const user = await getAuthenticatedUser(supabase);
  if (!user) redirect("/login?error=session&next=%2Fhome");

  return (
    <div className={styles.shell}>
      <HubSidebar email={user.email ?? "Signed-in account"} active="home" />
      <main className={styles.main}>{children}</main>
    </div>
  );
}
