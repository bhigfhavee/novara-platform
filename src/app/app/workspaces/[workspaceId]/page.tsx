import Link from "next/link";
import { notFound } from "next/navigation";
import { createProject, renameProject, renameWorkspace } from "@/app/app/actions";
import { getAuthenticatedUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";

type WorkspacePageProps = {
  params: Promise<{ workspaceId: string }>;
  searchParams: Promise<{ error?: string; notice?: string }>;
};

function formatCreatedDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);
}

export default async function WorkspacePage({ params, searchParams }: WorkspacePageProps) {
  const { workspaceId } = await params;
  const query = await searchParams;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(workspaceId)) notFound();

  const supabase = await createClient();
  const user = await getAuthenticatedUser(supabase);
  if (!user) notFound();

  const { data: workspace, error: workspaceError } = await supabase.from("workspaces")
    .select("id, name, created_at").eq("id", workspaceId).maybeSingle();
  if (workspaceError || !workspace) notFound();

  const [{ data: projects, error: projectsError }, { data: membership }] = await Promise.all([
    supabase.from("projects")
      .select("id, name, created_at").eq("workspace_id", workspaceId)
      .order("created_at", { ascending: true }),
    supabase.from("workspace_members")
      .select("role").eq("workspace_id", workspaceId).eq("user_id", user.id).maybeSingle(),
  ]);

  const projectCount = projectsError ? null : projects?.length ?? 0;
  const canManageWorkspace = membership?.role === "owner" || membership?.role === "admin";

  return (
    <div className="dashboard-content">
      <p className="breadcrumb"><Link href="/app/workspaces">Workspaces</Link> / {workspace.name}</p>
      <header className="page-heading">
        <div>
          <p className="eyebrow">WORKSPACE</p>
          <h1>{workspace.name}</h1>
          <p className="page-description">Projects and work organised in one place.</p>
        </div>
      </header>

      {query.notice === "workspace-updated" ? (
        <p className="form-message" role="status">Workspace name updated.</p>
      ) : null}
      {query.notice === "project-updated" ? (
        <p className="form-message" role="status">Project name updated.</p>
      ) : null}
      {query.error === "workspace-update" ? (
        <p className="form-message form-error" role="alert">The workspace could not be renamed. You may not have permission to manage it.</p>
      ) : null}
      {query.error === "project-update" ? (
        <p className="form-message form-error" role="alert">The project could not be renamed. Check your membership and try again.</p>
      ) : null}

      {canManageWorkspace ? (
        <section className="workspace-section" aria-labelledby="workspace-settings-title">
          <div className="section-heading">
            <div><p className="eyebrow">WORKSPACE SETTINGS</p><h2 id="workspace-settings-title">Workspace details</h2></div>
            <p className="section-copy">Only workspace owners and admins can change the workspace name.</p>
          </div>
          <form action={renameWorkspace} className="workspace-create-form">
            <input type="hidden" name="workspaceId" value={workspaceId} />
            <label className="visually-hidden" htmlFor="workspace-rename">Workspace name</label>
            <input id="workspace-rename" name="name" type="text" defaultValue={workspace.name} required minLength={2} maxLength={80} />
            <button className="primary-button" type="submit">Save workspace name</button>
          </form>
        </section>
      ) : null}

      <section className="workspace-section" aria-labelledby="projects-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">WORK IN PROGRESS</p>
            <h2 id="projects-title">Projects</h2>
          </div>
          <p className="section-copy">
            {projectCount === null
              ? "Project information is temporarily unavailable."
              : `${projectCount} ${projectCount === 1 ? "project" : "projects"} in this workspace.`}
          </p>
        </div>
        <form action={createProject} className="workspace-create-form">
          <input type="hidden" name="workspaceId" value={workspaceId} />
          <label className="visually-hidden" htmlFor="project-name">Project name</label>
          <input id="project-name" name="name" type="text" placeholder="Name your project" required minLength={2} maxLength={100} />
          <button className="primary-button" type="submit">Create project</button>
        </form>
        {query.error === "project-create" ? (
          <p className="form-message form-error" role="alert">The project could not be created. Check your access and try again.</p>
        ) : null}
        {projectsError ? (
          <p className="form-message form-error" role="alert">Projects could not be loaded. Refresh the page to try again.</p>
        ) : null}
        {!projectsError && projectCount === 0 ? (
          <div className="empty-state">
            <h3>No projects yet</h3>
            <p>Create the first project in this workspace.</p>
          </div>
        ) : null}
        {!projectsError && projectCount !== 0 ? (
          <div className="workspace-grid">
            {projects?.map((project) => (
              <article className="workspace-card" key={project.id}>
                <span className="workspace-card-mark">P</span>
                <span className="workspace-card-name">{project.name}</span>
                <span className="workspace-card-meta">Created {formatCreatedDate(project.created_at)}</span>
                <form action={renameProject} className="workspace-edit-form">
                  <input type="hidden" name="workspaceId" value={workspaceId} />
                  <input type="hidden" name="projectId" value={project.id} />
                  <label className="visually-hidden" htmlFor={`project-${project.id}-name`}>Project name</label>
                  <input id={`project-${project.id}-name`} name="name" type="text" defaultValue={project.name} required minLength={2} maxLength={100} />
                  <button className="secondary-button" type="submit">Save name</button>
                </form>
              </article>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}
