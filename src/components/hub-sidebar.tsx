import { BrandLockup } from "@/components/brand";
import Link from "next/link";
import { socialProfilesEnabled } from "@/lib/social/profile";
import { signOut } from "@/app/auth/actions";
import { ThemeControl } from "@/components/theme-control";

const destinations = [
  { id: "home", href: "/home", label: "Home" },
  { id: "applications", href: "/app/applications", label: "Applications" },
  { id: "intelligent", href: "/app/intelligent", label: "Noxaya" },
  { id: "workspaces", href: "/app/workspaces", label: "Workspaces" },
  { id: "welcome", href: "/app/welcome", label: "Welcome" },
  { id: "settings", href: "/app/settings", label: "Settings" },
  { id: "account", href: "/account", label: "Account" },
] as const;

export function HubSidebar({ email, active }: { email: string; active?: "home" | "account" }) {
  return (
    <aside className="hub-sidebar">
      <Link className="hub-brand" href="/home" aria-label="NOVARA Hub home"><BrandLockup /></Link>
      <details className="hub-menu" open>
      <summary>Navigation</summary>
      <nav className="hub-navigation" aria-label="Hub navigation">
        {destinations.map(item => <Link key={item.id} aria-current={active === item.id ? "page" : undefined} href={item.href}>{item.label}</Link>)}
        {socialProfilesEnabled() ? <Link href="/app/profile">Profile</Link> : null}
      </nav>
      </details>
      <details className="hub-account">
        <summary>Account menu</summary>
        <p className="hub-account-email">{email}</p>
        <ThemeControl />
        <form action={signOut}><button className="text-button" type="submit">Sign out</button></form>
      </details>
    </aside>
  );
}
