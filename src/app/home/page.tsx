import { BrandSymbol } from "@/components/brand";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import styles from "./home.module.css";

export const dynamic = "force-dynamic";

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(date);
}

export default async function HomePage() {
  const supabase = await createClient();
  const [{ data: claimsData }, { data: userData }] = await Promise.all([
    supabase.auth.getClaims(),
    supabase.auth.getUser(),
  ]);
  const profileName = userData.user?.user_metadata?.display_name;
  const emailName = typeof claimsData?.claims?.email === "string"
    ? claimsData.claims.email.split("@")[0]
    : "there";
  const displayName = typeof profileName === "string" && profileName.trim()
    ? profileName.trim()
    : emailName;
  const { data: workspaces, error, count } = await supabase.from("workspaces")
    .select("id, name, created_at", { count: "exact" })
    .order("created_at", { ascending: false }).limit(4);
  const workspaceCount = error ? null : count ?? workspaces?.length ?? 0;
  const { data: conversations, error: historyError } = await supabase.from("intelligent_conversations")
    .select("id, title, updated_at")
    .order("updated_at", { ascending: false }).order("id", { ascending: false }).limit(5);

  return (
    <div className={styles.content}>
      <header className={styles.heading}>
        <div>
          <p className={styles.eyebrow}>NOVARA HUB</p>
          <h1>Welcome back, {displayName}.</h1>
          <p>What would you like to do today?</p>
        </div>
        <Link className={styles.primaryAction} href="/app/applications">Explore applications</Link>
      </header>
      <section className={styles.featured} aria-labelledby="featured-title">
        <div className={styles.featuredCopy}>
          <h2 id="featured-title">Noxaya</h2>
          <p>Explore ideas, write, learn and solve problems. Currently in development preview.</p>
          <Link className={styles.textAction} href="/app/intelligent">Open assistant <span aria-hidden="true">→</span></Link>
        </div>
        <span className={styles.featureMark} aria-hidden="true"><BrandSymbol product="noxaya" /></span>
      </section>
      <section className="hub-welcome-note" aria-labelledby="welcome-title">
        <p className={styles.eyebrow}>NOVARA · OFFICIAL</p>
        <h2 id="welcome-title">Make NOVARA your own</h2>
        <p>Start a conversation, personalise your account, or organise your next project.</p>
        <Link className={styles.textAction} href="/app/welcome">Explore NOVARA <span aria-hidden="true">→</span></Link>
      </section>
      <section className={styles.productsSection} aria-labelledby="recent-title">
        <div className={styles.sectionHeading}>
          <h2 id="recent-title">Recent conversations</h2>
          <Link className={styles.textAction} href="/app/intelligent">All conversations</Link>
        </div>
        {historyError ? <p role="status" className={styles.note}>Recent conversations are temporarily unavailable.</p> : conversations?.length ? (
          <div className={styles.recentList}>
            {conversations.map(chat => <Link className={styles.recentItem} key={chat.id} href={`/app/intelligent/${chat.id}`}><span>{chat.title}</span><time dateTime={chat.updated_at}>{formatDate(chat.updated_at)}</time></Link>)}
          </div>
        ) : <p className={styles.note}>Your recent conversations will appear here. <Link className={styles.textAction} href="/app/intelligent">Start chatting</Link>.</p>}
      </section>
      <section className={styles.workspaceSection} aria-labelledby="workspace-title">
        <div className={styles.sectionHeading}>
          <div><p className={styles.eyebrow}>YOUR WORK</p><h2 id="workspace-title">Workspaces{workspaceCount === null ? "" : ` · ${workspaceCount}`}</h2></div>
          <Link className={styles.textAction} href="/app/workspaces">Manage workspaces <span aria-hidden="true">→</span></Link>
        </div>
        {error ? (
          <div className={styles.statePanel} role="status"><h3>Workspace information is unavailable</h3><p>We couldn&apos;t load your workspaces. Refresh the page to try again.</p></div>
        ) : workspaceCount === 0 ? (
          <div className={styles.statePanel}><h3>No workspaces yet</h3><p>Workspaces are optional spaces for organising projects.</p><Link className={styles.primaryAction} href="/app/workspaces">Create a workspace</Link></div>
        ) : (
          <div className={styles.workspaceGrid}>
            {workspaces?.map((workspace) => (
              <Link className={styles.workspaceCard} href={`/app/workspaces/${workspace.id}`} key={workspace.id}>
                <span className={styles.workspaceMark}>{workspace.name.slice(0, 1).toUpperCase()}</span>
                <span className={styles.workspaceName}>{workspace.name}</span>
                <span className={styles.workspaceDate}>Created {formatDate(workspace.created_at)}</span>
                <span className={styles.cardAction}>Open workspace <span aria-hidden="true">→</span></span>
              </Link>
            ))}
          </div>
        )}
        {!error && workspaceCount !== null && workspaceCount > 4 ? <p className={styles.moreWorkspaces}>Showing 4 of {workspaceCount} workspaces. <Link href="/app/workspaces">View all workspaces</Link></p> : null}
      </section>
      <section className={styles.productsSection} aria-labelledby="products-title">
        <div className={styles.sectionHeading}>
          <div><p className={styles.eyebrow}>THE ECOSYSTEM</p><h2 id="products-title">Your applications</h2></div>
          <Link className={styles.textAction} href="/app/applications">View applications <span aria-hidden="true">→</span></Link>
        </div>
        <div className={styles.productSummary}><div><strong>Noxaya</strong></div><Link className={styles.textAction} href="/app/intelligent">Open</Link></div>
      </section>
    </div>
  );
}
