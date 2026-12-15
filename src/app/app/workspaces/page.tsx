import Link from "next/link";
import { createWorkspace } from "@/app/app/actions";
import { createClient } from "@/lib/supabase/server";

type WorkspacesPageProps = { searchParams: Promise<{ error?: string }> };

function formatCreatedDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(date);
}

export default async function WorkspacesPage({ searchParams }: WorkspacesPageProps) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: workspaces, error } = await supabase.from("workspaces")
    .select("id, name, created_at")
    .order("created_at", { ascending: false });

  const workspaceCount = error ? null : workspaces?.length ?? 0;

  return (
    <div className="dashboard-content">
      <header className="page-heading">
        <div>
          <p className="eyebrow">YOUR ORGANISATION</p>
          <h1>Workspaces</h1>
          <p className="page-description">Create and manage the spaces where your projects and teams are organised.</p>
        </div>
      </header>
      <section className="workspace-section" aria-labelledby="workspace-list-title">
        <div className="section-heading">
          <div><p className="eyebrow">WORKSPACE MANAGEMENT</p><h2 id="workspace-list-title">All workspaces</h2></div>
          <p className="section-copy">
            {workspaceCount === null
              ? "Workspace information is temporarily unavailable."
              : `${workspaceCount} ${workspaceCount === 1 ? "workspace" : "workspaces"} in your organisation.`}
          </p>
        </div>
        <form action={createWorkspace} className="workspace-create-form">
          <label className="visually-hidden" htmlFor="workspace-name">Workspace name</label>
          <input id="workspace-name" name="name" type="text" placeholder="Name your workspace" required minLength={2} maxLength={80} />
          <button className="primary-button" type="submit">Create workspace</button>
        </form>
        {params.error === "workspace-name" ? (
          <p className="form-message form-error" role="alert">Workspace names must contain between 2 and 80 characters.</p>
        ) : null}
        {params.error === "workspace-create" ? (
          <p className="form-message form-error" role="alert">The workspace could not be created. Check your access and try again.</p>
        ) : null}
        {error ? (
          <p className="form-message form-error" role="alert">Workspaces could not be loaded. Refresh the page to try again.</p>
        ) : null}
        {!error && workspaceCount === 0 ? (
          <div className="empty-state">
            <h3>No workspaces yet</h3>
            <p>Create a workspace to organise projects and future NOVARA services.</p>
          </div>
        ) : null}
        {!error && workspaceCount !== 0 ? (
          <div className="workspace-grid">
            {workspaces?.map((workspace) => (
              <Link className="workspace-card" href={`/app/workspaces/${workspace.id}`} key={workspace.id}>
                <span className="workspace-card-mark">{workspace.name.slice(0, 1).toUpperCase()}</span>
                <span className="workspace-card-name">{workspace.name}</span>
                <span className="workspace-card-meta">Created {formatCreatedDate(workspace.created_at)}</span>
                <span className="workspace-card-action">Open workspace <span aria-hidden="true">→</span></span>
              </Link>
            ))}
          </div>
        ) : null}
      </section>
      <p className="page-back-link"><Link href="/home">Back to Hub overview</Link></p>
    </div>
  );
}
