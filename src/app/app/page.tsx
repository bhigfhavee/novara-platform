import Link from "next/link";
import { ApplicationDirectory } from "@/app/app/application-directory";
import { createWorkspace } from "@/app/app/actions";
import { createClient } from "@/lib/supabase/server";

type HubOverviewProps = { searchParams: Promise<{ error?: string }> };

function formatCreatedDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);
}

export default async function HubOverviewPage({ searchParams }: HubOverviewProps) {
  const params = await searchParams;
  const supabase = await createClient();
  const { data: workspaces, error } = await supabase.from("workspaces")
    .select("id, name, created_at").order("created_at", { ascending: true });

  const workspaceCount = error ? null : workspaces?.length ?? 0;
  const workspaceActionError = params.error === "workspace-create";
  const workspaceNameError = params.error === "workspace-name";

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
          <div>
            <p className="eyebrow">YOUR ORGANISATION</p>
            <h2 id="workspace-title">Workspaces</h2>
          </div>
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
        {workspaceNameError ? (
          <p className="form-message form-error" role="alert">Workspace names must contain between 2 and 80 characters.</p>
        ) : null}
        {workspaceActionError ? (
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
      <ApplicationDirectory />
    </div>
  );
}
