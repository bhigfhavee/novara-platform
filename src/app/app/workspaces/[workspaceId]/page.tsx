import Link from "next/link";
import { notFound } from "next/navigation";
import { createProject } from "@/app/app/actions";
import { createClient } from "@/lib/supabase/server";

type WorkspacePageProps = {
  params: Promise<{ workspaceId: string }>;
  searchParams: Promise<{ error?: string }>;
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
  if (!/^[0-9a-f-]{36}$/i.test(workspaceId)) notFound();

  const supabase = await createClient();
  const { data: workspace, error: workspaceError } = await supabase.from("workspaces")
    .select("id, name, created_at").eq("id", workspaceId).maybeSingle();
  if (workspaceError || !workspace) notFound();

  const { data: projects, error: projectsError } = await supabase.from("projects")
    .select("id, name, created_at").eq("workspace_id", workspaceId)
    .order("created_at", { ascending: true });

  const projectCount = projectsError ? null : projects?.length ?? 0;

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
              </article>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}
