-- NOVARA Hub workspace schema. Apply only to a dedicated NOVARA Supabase project.
create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 80),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','admin','member')),
  created_at timestamptz not null default now(),
  primary key (workspace_id,user_id)
);
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 100),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists workspace_members_user_id_idx on public.workspace_members(user_id,workspace_id);
create index if not exists projects_workspace_id_created_at_idx on public.projects(workspace_id,created_at);
create index if not exists workspaces_created_by_idx on public.workspaces(created_by);
create index if not exists projects_created_by_idx on public.projects(created_by);
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.projects enable row level security;
revoke all privileges on public.workspaces from anon, authenticated;
revoke all privileges on public.workspace_members from anon, authenticated;
revoke all privileges on public.projects from anon, authenticated;
revoke truncate, references, trigger, maintain on public.workspaces, public.workspace_members, public.projects from service_role;
grant select,insert,delete on public.workspaces to authenticated;
revoke update on public.workspaces from authenticated;
grant update(name,updated_at) on public.workspaces to authenticated;
grant select,insert on public.workspace_members to authenticated;
grant select,insert,delete on public.projects to authenticated;
revoke update on public.projects from authenticated;
grant update(name,updated_at) on public.projects to authenticated;

-- A narrow, non-exposed helper avoids recursive RLS evaluation when a creator
-- inserts their initial owner membership. The function can only answer whether
-- the current authenticated principal created the supplied workspace.
create schema if not exists private;
revoke all on schema private from public;
revoke all on schema private from anon;
grant usage on schema private to authenticated;

create or replace function private.is_workspace_creator(target_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select auth.uid()) is not null
    and exists (
      select 1
      from public.workspaces w
      where w.id = target_workspace_id
        and w.created_by = (select auth.uid())
    );
$$;

revoke all on function private.is_workspace_creator(uuid) from public;
revoke all on function private.is_workspace_creator(uuid) from anon;
grant execute on function private.is_workspace_creator(uuid) to authenticated;

drop policy if exists "Workspace members can read their workspaces" on public.workspaces;
create policy "Workspace members can read their workspaces" on public.workspaces for select to authenticated using (
  created_by=(select auth.uid()) or exists (
    select 1 from public.workspace_members wm where wm.workspace_id=workspaces.id and wm.user_id=(select auth.uid())
  )
);
drop policy if exists "Users can create their own workspaces" on public.workspaces;
create policy "Users can create their own workspaces" on public.workspaces for insert to authenticated with check (created_by=(select auth.uid()));
drop policy if exists "Workspace admins can update workspaces" on public.workspaces;
create policy "Workspace admins can update workspaces" on public.workspaces for update to authenticated using (exists (
  select 1 from public.workspace_members wm where wm.workspace_id=workspaces.id and wm.user_id=(select auth.uid()) and wm.role in ('owner','admin')
)) with check (exists (
  select 1 from public.workspace_members wm where wm.workspace_id=workspaces.id and wm.user_id=(select auth.uid()) and wm.role in ('owner','admin')
));
drop policy if exists "Workspace owners can delete workspaces" on public.workspaces;
create policy "Workspace owners can delete workspaces" on public.workspaces for delete to authenticated using (exists (
  select 1 from public.workspace_members wm where wm.workspace_id=workspaces.id and wm.user_id=(select auth.uid()) and wm.role='owner'
));

drop policy if exists "Users can read their own memberships" on public.workspace_members;
create policy "Users can read their own memberships" on public.workspace_members for select to authenticated using (user_id=(select auth.uid()));
drop policy if exists "Workspace creators can add themselves as owner" on public.workspace_members;
create policy "Workspace creators can add themselves as owner" on public.workspace_members for insert to authenticated with check (
  user_id=(select auth.uid())
  and role='owner'
  and private.is_workspace_creator(workspace_members.workspace_id)
);

drop policy if exists "Workspace members can read projects" on public.projects;
create policy "Workspace members can read projects" on public.projects for select to authenticated using (exists (
  select 1 from public.workspace_members wm where wm.workspace_id=projects.workspace_id and wm.user_id=(select auth.uid())
));
drop policy if exists "Workspace members can create projects" on public.projects;
create policy "Workspace members can create projects" on public.projects for insert to authenticated with check (
  created_by=(select auth.uid()) and exists (
    select 1 from public.workspace_members wm where wm.workspace_id=projects.workspace_id and wm.user_id=(select auth.uid())
  )
);
drop policy if exists "Workspace members can update projects" on public.projects;
create policy "Workspace members can update projects" on public.projects for update to authenticated using (exists (
  select 1 from public.workspace_members wm where wm.workspace_id=projects.workspace_id and wm.user_id=(select auth.uid())
)) with check (exists (
  select 1 from public.workspace_members wm where wm.workspace_id=projects.workspace_id and wm.user_id=(select auth.uid())
));
drop policy if exists "Workspace admins can delete projects" on public.projects;
create policy "Workspace admins can delete projects" on public.projects for delete to authenticated using (exists (
  select 1 from public.workspace_members wm where wm.workspace_id=projects.workspace_id and wm.user_id=(select auth.uid()) and wm.role in ('owner','admin')
));

create or replace function public.create_workspace(workspace_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  new_workspace_id uuid;
  current_user_id uuid := (select auth.uid());
begin
  if current_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if workspace_name is null
    or char_length(trim(workspace_name)) not between 2 and 80
  then
    raise exception 'Workspace name must contain between 2 and 80 characters'
      using errcode = '22023';
  end if;
  insert into public.workspaces(name, created_by)
  values (trim(workspace_name), current_user_id)
  returning id into new_workspace_id;
  insert into public.workspace_members(workspace_id, user_id, role)
  values (new_workspace_id, current_user_id, 'owner');
  return new_workspace_id;
end;
$function$;
revoke all on function public.create_workspace(text) from public, anon, authenticated, service_role;
grant execute on function public.create_workspace(text) to authenticated;
