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

  return (
    <div className={styles.content}>
      <header className={styles.heading}>
        <div>
          <p className={styles.eyebrow}>NOVARA HUB / OVERVIEW</p>
          <h1>Welcome back, {displayName}.</h1>
          <p>Your connected NOVARA workspace starts here.</p>
        </div>
        <Link className={styles.primaryAction} href="/app/applications">Explore products</Link>
      </header>
      <section className={styles.featured} aria-labelledby="featured-title">
        <div className={styles.featuredCopy}>
          <p className={styles.eyebrow}>PRIVATE DEVELOPMENT PREVIEW</p>
          <h2 id="featured-title">NOVARA Intelligent</h2>
          <p>The first product being prepared for the NOVARA ecosystem. The current preview is not yet an operational AI assistant.</p>
          <Link className={styles.textAction} href="/app/intelligent">View development preview <span aria-hidden="true">→</span></Link>
        </div>
        <span className={styles.featureMark} aria-hidden="true">NI</span>
      </section>
      <section className={styles.workspaceSection} aria-labelledby="workspace-title">
        <div className={styles.sectionHeading}>
          <div><p className={styles.eyebrow}>YOUR WORK</p><h2 id="workspace-title">Workspaces{workspaceCount === null ? "" : ` · ${workspaceCount}`}</h2></div>
          <Link className={styles.textAction} href="/app/workspaces">Manage workspaces <span aria-hidden="true">→</span></Link>
        </div>
        {error ? (
          <div className={styles.statePanel} role="status"><h3>Workspace information is unavailable</h3><p>We couldn&apos;t load your workspaces. Refresh the page to try again.</p></div>
        ) : workspaceCount === 0 ? (
          <div className={styles.statePanel}><h3>Your workspace starts here</h3><p>Create a workspace to organise projects and future NOVARA services.</p><Link className={styles.primaryAction} href="/app/workspaces">Create a workspace</Link></div>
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
          <div><p className={styles.eyebrow}>THE ECOSYSTEM</p><h2 id="products-title">Your products</h2></div>
          <Link className={styles.textAction} href="/app/applications">View product directory <span aria-hidden="true">→</span></Link>
        </div>
        <div className={styles.productSummary}><div><strong>NOVARA Intelligent</strong><span>Private development preview</span></div><span className={styles.previewStatus}>Preview</span></div>
        <p className={styles.note}>Other NOVARA products remain planned and are not currently available. We will show access here as products are released.</p>
      </section>
    </div>
  );
}
