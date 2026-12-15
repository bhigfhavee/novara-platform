import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { signOut } from "@/app/auth/actions";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export default async function PlatformLayout({ children }: Readonly<{ children: ReactNode }>) {
  if (!isSupabaseConfigured()) redirect("/login?error=configuration");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) redirect("/login");
  const email = typeof data.claims.email === "string" ? data.claims.email : "Signed-in account";

  return (
    <div className="platform-shell">
      <aside className="platform-sidebar">
        <Link className="wordmark" href="/">NOVARA<span>.</span></Link>
        <p className="sidebar-label">PLATFORM</p>
        <nav aria-label="Main navigation" className="platform-nav">
          <Link className="nav-link nav-link-active" href="/app#overview">Overview</Link>
          <Link className="nav-link" href="/app#workspaces">Workspaces</Link>
          <Link className="nav-link" href="/app#applications">Applications</Link>
          <Link className="nav-link" href="/app/intelligent">NOVARA Intelligent</Link>
        </nav>
        <div className="sidebar-account">
          <span className="account-email">{email}</span>
          <form action={signOut}><button className="text-button" type="submit">Sign out</button></form>
        </div>
      </aside>
      <main className="platform-main" id="overview">{children}</main>
    </div>
  );
}
