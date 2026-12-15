begin;

create extension if not exists pgtap with schema extensions;

select plan(41);

-- All fixtures are transaction-scoped and rolled back after the suite.
insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'owner-a@novara-test.invalid'),
  ('22222222-2222-4222-8222-222222222222', 'owner-b@novara-test.invalid'),
  ('33333333-3333-4333-8333-333333333333', 'member-a@novara-test.invalid');

insert into public.workspaces (id, name, created_by) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Workspace A', '11111111-1111-4111-8111-111111111111'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Workspace B', '22222222-2222-4222-8222-222222222222');

insert into public.workspace_members (workspace_id, user_id, role) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 'owner'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '33333333-3333-4333-8333-333333333333', 'member'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '22222222-2222-4222-8222-222222222222', 'owner');

insert into public.projects (id, workspace_id, name, created_by) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Project A', '11111111-1111-4111-8111-111111111111'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaac', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Owner deletion test', '11111111-1111-4111-8111-111111111111'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbc', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Project B', '22222222-2222-4222-8222-222222222222');

select ok(
  (select relrowsecurity from pg_class where oid = 'public.workspaces'::regclass),
  'RLS is enabled on workspaces'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.workspace_members'::regclass),
  'RLS is enabled on workspace_members'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.projects'::regclass),
  'RLS is enabled on projects'
);
select ok(
  not has_schema_privilege('anon', 'private', 'USAGE'),
  'the private helper schema is not exposed to anon'
);
select ok(
  not has_function_privilege('anon', 'private.is_workspace_creator(uuid)', 'EXECUTE'),
  'anon cannot execute the workspace creator helper'
);
select ok(
  has_schema_privilege('authenticated', 'private', 'USAGE'),
  'authenticated can resolve the helper used by its RLS policy'
);
select ok(
  has_function_privilege('authenticated', 'private.is_workspace_creator(uuid)', 'EXECUTE'),
  'authenticated can execute the narrow workspace creator helper'
);

select ok(
  not has_table_privilege('anon', 'public.workspaces', 'SELECT'),
  'anon has no access to workspace records'
);
select ok(
  not has_column_privilege('authenticated', 'public.workspaces', 'created_by', 'UPDATE'),
  'authenticated cannot change workspace ownership'
);
select ok(
  not has_column_privilege('authenticated', 'public.projects', 'workspace_id', 'UPDATE'),
  'authenticated cannot move projects between workspaces'
);
select ok(
  not has_table_privilege('authenticated', 'public.workspace_members', 'UPDATE'),
  'authenticated cannot mutate membership records directly'
);

-- Workspace A owner.
set local role authenticated;
set local "request.jwt.claim.sub" = '11111111-1111-4111-8111-111111111111';

select is(
  (select count(*)::integer from public.workspaces where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  1,
  'an owner can read their workspace'
);
select is(
  (select count(*)::integer from public.workspaces where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  0,
  'an owner cannot read another tenant workspace'
);
select is(
  (select count(*)::integer from public.projects where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab'),
  1,
  'an owner can read a project in their workspace'
);
select is(
  (select count(*)::integer from public.projects where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbc'),
  0,
  'an owner cannot read another tenant project'
);
select throws_ok(
  $$
    insert into public.projects (id, workspace_id, name, created_by)
    values (
      'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      'Cross-tenant project',
      '11111111-1111-4111-8111-111111111111'
    )
  $$,
  '42501',
  null::text,
  'an owner cannot create a project in another tenant'
);
select throws_ok(
  $$
    update public.projects
    set workspace_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
    where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab'
  $$,
  '42501',
  null::text,
  'an owner cannot reassign a project to another workspace'
);
select throws_ok(
  $$
    update public.projects
    set created_by = '22222222-2222-4222-8222-222222222222'
    where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab'
  $$,
  '42501',
  null::text,
  'an owner cannot reassign project ownership'
);
select lives_ok(
  $$ select public.create_workspace('RPC-created workspace') $$,
  'the create_workspace RPC creates a workspace for the authenticated owner'
);
select is(
  (select count(*)::integer from public.workspaces where name = 'RPC-created workspace'),
  1,
  'the RPC-created workspace is visible to its creator'
);
select is(
  (
    select count(*)::integer
    from public.workspace_members wm
    join public.workspaces w on w.id = wm.workspace_id
    where w.name = 'RPC-created workspace'
      and wm.user_id = '11111111-1111-4111-8111-111111111111'
      and wm.role = 'owner'
  ),
  1,
  'the create_workspace RPC creates the owner membership'
);
select lives_ok(
  $$
    delete from public.projects
    where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaac'
  $$,
  'a workspace owner can delete a project in their workspace'
);
select is(
  (select count(*)::integer from public.projects where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaac'),
  0,
  'the owner deletion removes the selected project'
);

-- A regular member of Workspace A.
set local "request.jwt.claim.sub" = '33333333-3333-4333-8333-333333333333';

select is(
  (select count(*)::integer from public.workspaces where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  1,
  'a workspace member can read their shared workspace'
);
select is(
  (select count(*)::integer from public.projects where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab'),
  1,
  'a workspace member can read a project in their workspace'
);
select lives_ok(
  $$
    insert into public.projects (id, workspace_id, name, created_by)
    values (
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      'Member-created project',
      '33333333-3333-4333-8333-333333333333'
    )
  $$,
  'a workspace member can create a project in their workspace'
);
select lives_ok(
  $$
    delete from public.projects
    where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab'
  $$,
  'a regular member delete attempt completes under RLS'
);
select is(
  (select count(*)::integer from public.projects where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab'),
  1,
  'a regular member cannot delete a project'
);
select lives_ok(
  $$
    delete from public.workspaces
    where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  $$,
  'a regular member workspace delete attempt completes under RLS'
);
select is(
  (select count(*)::integer from public.workspaces where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  1,
  'a regular member cannot delete a workspace'
);
select lives_ok(
  $$
    update public.workspaces
    set name = 'Unauthorized workspace rename'
    where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  $$,
  'a regular member workspace update attempt completes under RLS'
);
select is(
  (select name from public.workspaces where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  'Workspace A',
  'a regular member cannot rename the workspace'
);
select lives_ok(
  $$
    update public.projects
    set name = 'Project A renamed by member'
    where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab'
  $$,
  'a regular member can update a project in their workspace'
);
select is(
  (select name from public.projects where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab'),
  'Project A renamed by member',
  'a regular member project update is persisted'
);
select throws_ok(
  $$
    insert into public.workspace_members (workspace_id, user_id, role)
    values (
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '33333333-3333-4333-8333-333333333333',
      'owner'
    )
  $$,
  '42501',
  null::text,
  'a regular member cannot promote themselves to workspace owner'
);

-- An unrelated user who owns Workspace B.
set local "request.jwt.claim.sub" = '22222222-2222-4222-8222-222222222222';

select is(
  (select count(*)::integer from public.workspaces where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  1,
  'a second tenant owner can read their own workspace'
);
select is(
  (select count(*)::integer from public.workspaces where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  0,
  'a second tenant owner cannot read Workspace A'
);
select is(
  (select count(*)::integer from public.projects where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbc'),
  1,
  'a second tenant owner can read their own project'
);
select is(
  (select count(*)::integer from public.projects where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab'),
  0,
  'a second tenant owner cannot read Project A'
);
select is(
  (
    select count(*)::integer
    from public.workspace_members
    where workspace_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
      and user_id = '33333333-3333-4333-8333-333333333333'
  ),
  0,
  'a second tenant owner cannot inspect another workspace membership'
);
select throws_ok(
  $$
    insert into public.workspace_members (workspace_id, user_id, role)
    values (
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '22222222-2222-4222-8222-222222222222',
      'owner'
    )
  $$,
  '42501',
  null::text,
  'a user cannot grant themselves owner membership in another tenant'
);

select * from finish();
rollback;
