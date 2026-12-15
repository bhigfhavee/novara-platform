import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { signOut } from "@/app/auth/actions";
import { ThemeControl } from "@/components/theme-control";
import { getAuthenticatedUser } from "@/lib/supabase/auth";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export default async function AccountLayout({ children }: Readonly<{ children: ReactNode }>) {
  if (!isSupabaseConfigured()) redirect("/login?error=configuration&next=%2Faccount");

  const supabase = await createClient();
  const user = await getAuthenticatedUser(supabase);
  if (!user) redirect("/login?error=session&next=%2Faccount");

  return (
    <div className="platform-shell">
      <aside className="platform-sidebar">
        <Link className="wordmark" href="/">NOVARA<span>.</span></Link>
        <p className="sidebar-label">PLATFORM</p>
        <nav aria-label="Main navigation" className="platform-nav">
          <Link className="nav-link" href="/home">Overview</Link>
          <Link className="nav-link" href="/app/workspaces">Workspaces</Link>
          <Link className="nav-link" href="/app/applications">Applications</Link>
          <Link className="nav-link" href="/app/intelligent">NOVARA Intelligent</Link>
          <Link className="nav-link" href="/account" aria-current="page">Account settings</Link>
        </nav>
        <ThemeControl />
        <div className="sidebar-account">
          <span className="account-email">{user.email ?? "Signed-in account"}</span>
          <form action={signOut}><button className="text-button" type="submit">Sign out</button></form>
        </div>
      </aside>
      <main className="platform-main">{children}</main>
    </div>
  );
}
