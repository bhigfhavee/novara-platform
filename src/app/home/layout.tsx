import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { signOut } from "@/app/auth/actions";
import { ThemeControl } from "@/components/theme-control";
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
      <aside className={styles.sidebar}>
        <Link className={styles.brand} href="/home" aria-label="NOVARA Hub home">NOVARA<span>.</span></Link>
        <p className={styles.sidebarLabel}>NOVARA HUB</p>
        <nav className={styles.navigation} aria-label="Hub navigation">
          <Link className={styles.activeLink} href="/home" aria-current="page">Home</Link>
          <Link href="/app/applications">Applications</Link>
          <Link href="/app/intelligent">NOVARA Intelligent</Link>
          <Link href="/account">Account</Link>
          <Link href="/app/settings">Settings</Link>
        </nav>
        <ThemeControl />
        <div className={styles.account}>
          <span className={styles.accountLabel}>SIGNED IN AS</span>
          <span className={styles.email}>{user.email ?? "Signed-in account"}</span>
          <form action={signOut}><button className={styles.signOut} type="submit">Sign out</button></form>
        </div>
      </aside>
      <main className={styles.main}>{children}</main>
    </div>
  );
}
