-- Revoke broad API access from the existing Hub tables.
revoke all privileges on table public.workspaces, public.workspace_members, public.projects from anon;
revoke all privileges on table public.workspaces, public.workspace_members, public.projects from authenticated;
grant select, insert, update, delete on table public.workspaces, public.workspace_members, public.projects to authenticated;

-- The service role keeps application CRUD but does not need table-maintenance powers.
revoke truncate, references, trigger, maintain on table public.workspaces, public.workspace_members, public.projects from service_role;

-- Narrow defaults for objects created by postgres in the public API schema.
alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated, service_role;
alter default privileges for role postgres
  revoke execute on functions from public;
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated, service_role;
