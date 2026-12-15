import Link from "next/link";
import { ApplicationDirectory } from "@/app/app/application-directory";
import { createWorkspace } from "@/app/app/actions";
import { createClient } from "@/lib/supabase/server";

type HubOverviewProps = { searchParams: Promise<{ error?: string }> };

export default async function HubOverviewPage({ searchParams }: HubOverviewProps) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: workspaces, error } = await supabase.from("workspaces")
    .select("id, name, created_at").order("created_at", { ascending: true });

  return (
    <div className="dashboard-content">
      <header className="page-heading" aria-labelledby="hub-title">
        <div>
          <p className="eyebrow">NOVARA HUB</p>
          <h1 id="hub-title">Your platform</h1>
          <p className="page-description">One place to organise your work and access NOVARA applications.</p>
        </div>
      </header>
      <section className="workspace-section" id="workspaces" aria-labelledby="workspace-title">
        <div className="section-heading">
          <div><p className="eyebrow">YOUR ORGANISATION</p><h2 id="workspace-title">Workspaces</h2></div>
          <p className="section-copy">Keep projects and shared work organised in one place.</p>
        </div>
        <form action={createWorkspace} className="workspace-create-form">
          <label className="visually-hidden" htmlFor="workspace-name">Workspace name</label>
          <input id="workspace-name" name="name" type="text" placeholder="Name your workspace" required minLength={2} maxLength={80} />
          <button className="primary-button" type="submit">Create workspace</button>
        </form>
        {params.error === "workspace-create" || error ? (
          <p className="form-message form-error" role="alert">Workspace data is unavailable. Confirm that the NOVARA database schema has been applied.</p>
        ) : null}
        {!error && workspaces?.length === 0 ? (
          <div className="empty-state"><h3>No workspaces yet</h3><p>Create a workspace to organise projects and future NOVARA services.</p></div>
        ) : null}
        <div className="workspace-grid">
          {workspaces?.map((workspace) => (
            <Link className="workspace-card" href={`/app/workspaces/${workspace.id}`} key={workspace.id}>
              <span className="workspace-card-mark">{workspace.name.slice(0, 1).toUpperCase()}</span>
              <span className="workspace-card-name">{workspace.name}</span>
              <span className="workspace-card-meta">Open workspace</span>
            </Link>
          ))}
        </div>
      </section>
      <ApplicationDirectory />
    </div>
  );
}
