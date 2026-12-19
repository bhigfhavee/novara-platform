-- Fix workspace creation failing because workspace_members INSERT policy
-- reads workspaces while workspaces SELECT policy reads workspace_members.
-- The trusted RPC owns the two-row creation transaction and bypasses RLS;
-- authenticated callers can only create a workspace for their own auth.uid().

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
