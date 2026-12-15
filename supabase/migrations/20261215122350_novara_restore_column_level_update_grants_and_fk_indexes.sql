-- Restore the narrow update surface defined by the NOVARA Hub schema.
-- RLS controls rows; column grants prevent changing tenant/ownership keys.
revoke update on table public.workspaces from authenticated;
grant update (name, updated_at) on table public.workspaces to authenticated;

revoke update on table public.projects from authenticated;
grant update (name, updated_at) on table public.projects to authenticated;

-- Membership records are created by the workspace creation flow and are not
-- directly mutable by ordinary authenticated clients.
revoke update, delete on table public.workspace_members from authenticated;

-- Cover the remaining auth.users foreign keys. Existing indexes already cover
-- projects.workspace_id and workspace_members.workspace_id/user_id.
create index if not exists workspaces_created_by_idx
  on public.workspaces (created_by);
create index if not exists projects_created_by_idx
  on public.projects (created_by);
