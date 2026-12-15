-- NOVARA Intelligent: atomic quota reservations and usage accounting.
-- No policy rows are seeded: generation remains fail-closed until owner-approved
-- limits are configured through a reviewed migration or trusted administrative path.

create table public.intelligent_usage_policies (
  id uuid primary key default gen_random_uuid(),
  subject_type text not null check (subject_type in ('user', 'workspace')),
  subject_id uuid not null,
  policy_version text not null check (char_length(trim(policy_version)) between 1 and 64),
  approved_by uuid, -- Opaque approver ID; does not block account deletion.
  approved_at timestamptz,
  window_seconds integer not null check (window_seconds between 1 and 2592000),
  max_requests integer not null check (max_requests > 0),
  max_input_tokens bigint not null check (max_input_tokens between 1 and 9007199254740991),
  max_output_tokens bigint not null check (max_output_tokens between 1 and 9007199254740991),
  max_concurrent_requests integer not null check (max_concurrent_requests > 0),
  max_prompt_characters integer not null check (max_prompt_characters between 1 and 12000),
  max_output_tokens_per_request integer not null check (max_output_tokens_per_request between 1 and 8192),
  enabled boolean not null default false,
  effective_at timestamptz not null default now(),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  constraint intelligent_usage_policy_expiry_check
    check (expires_at is null or expires_at > effective_at),
  constraint intelligent_usage_policy_approval_check
    check (not enabled or (approved_by is not null and approved_at is not null)),
  constraint intelligent_usage_policy_version_unique
    unique (subject_type, subject_id, policy_version)
);

create unique index intelligent_usage_one_enabled_policy_per_subject
  on public.intelligent_usage_policies(subject_type, subject_id)
  where enabled;

create table public.intelligent_usage_reservations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  workspace_id uuid references public.workspaces(id) on delete set null,
  -- Deliberately not an FK: deleting conversation content must not erase accounting records.
  conversation_id uuid not null,
  provider_id text not null check (char_length(trim(provider_id)) between 1 and 80),
  model text not null check (char_length(trim(model)) between 1 and 160),
  user_policy_id uuid not null references public.intelligent_usage_policies(id),
  workspace_policy_id uuid references public.intelligent_usage_policies(id),
  idempotency_key text not null check (char_length(trim(idempotency_key)) between 8 and 128),
  prompt_characters integer not null check (prompt_characters between 1 and 12000),
  reserved_input_tokens bigint not null check (reserved_input_tokens between 1 and 9007199254740991),
  requested_output_tokens integer not null check (requested_output_tokens between 1 and 8192),
  status text not null default 'reserved'
    check (status in ('reserved', 'reconciliation_required', 'committed', 'released', 'expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  completed_at timestamptz,
  constraint intelligent_usage_reservation_idempotency_unique
    unique (owner_id, idempotency_key)
);

create table public.intelligent_usage_events (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null unique
    references public.intelligent_usage_reservations(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  workspace_id uuid references public.workspaces(id) on delete set null,
  -- Keep only the opaque conversation identifier; preserve the accounting event on thread deletion.
  conversation_id uuid not null,
  provider_id text not null check (char_length(trim(provider_id)) between 1 and 80),
  model text not null check (char_length(trim(model)) between 1 and 160),
  input_tokens bigint not null check (input_tokens between 0 and 9007199254740991),
  output_tokens bigint not null check (output_tokens between 0 and 9007199254740991),
  total_tokens bigint generated always as (input_tokens + output_tokens) stored,
  created_at timestamptz not null default now()
);

create index intelligent_usage_reservations_owner_window_idx
  on public.intelligent_usage_reservations(owner_id, created_at desc);
create index intelligent_usage_reservations_workspace_window_idx
  on public.intelligent_usage_reservations(workspace_id, created_at desc)
  where workspace_id is not null;
create index intelligent_usage_reservations_active_owner_idx
  on public.intelligent_usage_reservations(owner_id, expires_at)
  where status in ('reserved', 'reconciliation_required');
create index intelligent_usage_reservations_active_workspace_idx
  on public.intelligent_usage_reservations(workspace_id, expires_at)
  where status in ('reserved', 'reconciliation_required') and workspace_id is not null;
create index intelligent_usage_events_owner_window_idx
  on public.intelligent_usage_events(owner_id, created_at desc);
create index intelligent_usage_events_workspace_window_idx
  on public.intelligent_usage_events(workspace_id, created_at desc)
  where workspace_id is not null;

alter table public.intelligent_usage_policies enable row level security;
alter table public.intelligent_usage_reservations enable row level security;
alter table public.intelligent_usage_events enable row level security;

revoke all privileges on public.intelligent_usage_policies,
  public.intelligent_usage_reservations, public.intelligent_usage_events
  from public, anon, authenticated, service_role;

create or replace function public.reserve_intelligent_usage(
  p_owner_id uuid,
  p_workspace_id uuid,
  p_conversation_id uuid,
  p_provider_id text,
  p_model text,
  p_idempotency_key text,
  p_prompt_characters integer,
  p_reserved_input_tokens bigint,
  p_requested_output_tokens integer,
  p_ttl_seconds integer default 120
)
returns table (reservation_id uuid, reservation_status text, replayed boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_user_policy public.intelligent_usage_policies%rowtype;
  v_workspace_policy public.intelligent_usage_policies%rowtype;
  v_existing public.intelligent_usage_reservations%rowtype;
  v_conversation_owner uuid;
  v_conversation_workspace uuid;
  v_requests bigint;
  v_input_tokens bigint;
  v_output_tokens bigint;
  v_in_flight bigint;
  v_window_start timestamptz;
  v_workspace_policy_id uuid;
  v_reservation_id uuid;
  v_status text;
begin
  if (select auth.role()) is distinct from 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  if p_owner_id is null
    or p_conversation_id is null
    or p_provider_id is null
    or char_length(trim(p_provider_id)) not between 1 and 80
    or p_model is null
    or char_length(trim(p_model)) not between 1 and 160
    or p_idempotency_key is null
    or char_length(trim(p_idempotency_key)) not between 8 and 128
    or p_prompt_characters is null
    or p_prompt_characters not between 1 and 12000
    or p_reserved_input_tokens is null
    or p_reserved_input_tokens not between 1 and 9007199254740991
    or p_requested_output_tokens is null
    or p_requested_output_tokens not between 1 and 8192
    or p_ttl_seconds is null
    or p_ttl_seconds not between 15 and 300
  then
    raise exception 'invalid_usage_reservation' using errcode = '22023';
  end if;

  -- Serialize reuse of the same key before checking the unique reservation.
  perform pg_advisory_xact_lock(
    hashtextextended(p_owner_id::text || ':' || p_idempotency_key, 0)
  );
  v_now := clock_timestamp();

  select c.owner_id, c.workspace_id
    into v_conversation_owner, v_conversation_workspace
  from public.intelligent_conversations c
  where c.id = p_conversation_id
    and c.owner_id = p_owner_id;

  if not found or v_conversation_workspace is distinct from p_workspace_id then
    raise exception 'conversation_scope_mismatch' using errcode = '42501';
  end if;

  if p_workspace_id is not null then
    -- Hold membership through reservation creation so a concurrent removal
    -- cannot race the authorization check.
    perform 1
    from public.workspace_members wm
    where wm.workspace_id = p_workspace_id
      and wm.user_id = p_owner_id
    for key share;

    if not found then
      raise exception 'workspace_membership_required' using errcode = '42501';
    end if;
  end if;

  select r.* into v_existing
  from public.intelligent_usage_reservations r
  where r.owner_id = p_owner_id
    and r.idempotency_key = p_idempotency_key
  for update;

  if found then
    v_now := clock_timestamp();
    if v_existing.workspace_id is distinct from p_workspace_id
      or v_existing.conversation_id <> p_conversation_id
      or v_existing.provider_id <> p_provider_id
      or v_existing.model <> p_model
      or v_existing.prompt_characters <> p_prompt_characters
      or v_existing.reserved_input_tokens <> p_reserved_input_tokens
      or v_existing.requested_output_tokens <> p_requested_output_tokens
    then
      raise exception 'idempotency_key_conflict' using errcode = 'P0001';
    end if;

    v_status := case
      when v_existing.status = 'reserved' and v_existing.expires_at <= v_now then 'expired'
      else v_existing.status
    end;

    -- Report expiry to retries without invalidating the original in-flight call.
    return query select v_existing.id, v_status, true;
    return;
  end if;

  select p.* into v_user_policy
  from public.intelligent_usage_policies p
  where p.subject_type = 'user'
    and p.subject_id = p_owner_id
    and p.enabled
    and p.effective_at <= v_now
    and (p.expires_at is null or p.expires_at > v_now)
  for update;

  if not found then
    raise exception 'usage_policy_unavailable' using errcode = 'P0001';
  end if;

  v_workspace_policy_id := null;
  if p_workspace_id is not null then
    select p.* into v_workspace_policy
    from public.intelligent_usage_policies p
    where p.subject_type = 'workspace'
      and p.subject_id = p_workspace_id
      and p.enabled
      and p.effective_at <= v_now
      and (p.expires_at is null or p.expires_at > v_now)
    for update;

    if not found then
      raise exception 'workspace_usage_policy_unavailable' using errcode = 'P0001';
    end if;
    v_workspace_policy_id := v_workspace_policy.id;
  end if;

  -- Recheck policy validity after any row-lock wait.
  v_now := clock_timestamp();
  if not v_user_policy.enabled
    or v_user_policy.effective_at > v_now
    or (v_user_policy.expires_at is not null and v_user_policy.expires_at <= v_now)
  then
    raise exception 'usage_policy_unavailable' using errcode = 'P0001';
  end if;
  if p_workspace_id is not null and (
    not v_workspace_policy.enabled
    or v_workspace_policy.effective_at > v_now
    or (v_workspace_policy.expires_at is not null and v_workspace_policy.expires_at <= v_now)
  ) then
    raise exception 'workspace_usage_policy_unavailable' using errcode = 'P0001';
  end if;

  if p_prompt_characters > v_user_policy.max_prompt_characters
    or p_requested_output_tokens > v_user_policy.max_output_tokens_per_request
  then
    raise exception 'request_limit_exceeded' using errcode = 'P0001';
  end if;

  v_window_start := v_now - make_interval(secs => v_user_policy.window_seconds);
  select count(*)::bigint,
    coalesce(sum(u.input_tokens), 0)::bigint,
    coalesce(sum(u.output_tokens), 0)::bigint
  into v_requests, v_input_tokens, v_output_tokens
  from (
    select e.input_tokens, e.output_tokens
    from public.intelligent_usage_events e
    where e.owner_id = p_owner_id and e.created_at >= v_window_start
    union all
    select r.reserved_input_tokens, r.requested_output_tokens::bigint
    from public.intelligent_usage_reservations r
    where r.owner_id = p_owner_id
      and (
        r.status = 'reconciliation_required'
        or (r.status = 'reserved' and r.expires_at > v_now)
      )
  ) u;

  select count(*)::bigint into v_in_flight
  from public.intelligent_usage_reservations r
  where r.owner_id = p_owner_id
    and (
      r.status = 'reconciliation_required'
      or (r.status = 'reserved' and r.expires_at > v_now)
    );

  if v_requests + 1 > v_user_policy.max_requests
    or v_input_tokens + p_reserved_input_tokens > v_user_policy.max_input_tokens
    or v_output_tokens + p_requested_output_tokens > v_user_policy.max_output_tokens
    or v_in_flight >= v_user_policy.max_concurrent_requests
  then
    raise exception 'user_usage_limit_exceeded' using errcode = 'P0001';
  end if;

  if p_workspace_id is not null then
    if p_prompt_characters > v_workspace_policy.max_prompt_characters
      or p_requested_output_tokens > v_workspace_policy.max_output_tokens_per_request
    then
      raise exception 'workspace_request_limit_exceeded' using errcode = 'P0001';
    end if;

    v_window_start := v_now - make_interval(secs => v_workspace_policy.window_seconds);
    select count(*)::bigint,
      coalesce(sum(u.input_tokens), 0)::bigint,
      coalesce(sum(u.output_tokens), 0)::bigint
    into v_requests, v_input_tokens, v_output_tokens
    from (
      select e.input_tokens, e.output_tokens
      from public.intelligent_usage_events e
      where e.workspace_id = p_workspace_id and e.created_at >= v_window_start
      union all
      select r.reserved_input_tokens, r.requested_output_tokens::bigint
      from public.intelligent_usage_reservations r
      where r.workspace_id = p_workspace_id
        and (
          r.status = 'reconciliation_required'
          or (r.status = 'reserved' and r.expires_at > v_now)
        )
    ) u;

    select count(*)::bigint into v_in_flight
    from public.intelligent_usage_reservations r
    where r.workspace_id = p_workspace_id
      and (
        r.status = 'reconciliation_required'
        or (r.status = 'reserved' and r.expires_at > v_now)
      );

    if v_requests + 1 > v_workspace_policy.max_requests
      or v_input_tokens + p_reserved_input_tokens > v_workspace_policy.max_input_tokens
      or v_output_tokens + p_requested_output_tokens > v_workspace_policy.max_output_tokens
      or v_in_flight >= v_workspace_policy.max_concurrent_requests
    then
      raise exception 'workspace_usage_limit_exceeded' using errcode = 'P0001';
    end if;
  end if;

  insert into public.intelligent_usage_reservations (
    owner_id, workspace_id, conversation_id, provider_id, model, user_policy_id, workspace_policy_id,
    idempotency_key, prompt_characters, reserved_input_tokens, requested_output_tokens,
    status, created_at, expires_at
  ) values (
    p_owner_id, p_workspace_id, p_conversation_id, p_provider_id, p_model, v_user_policy.id, v_workspace_policy_id,
    p_idempotency_key, p_prompt_characters, p_reserved_input_tokens, p_requested_output_tokens,
    'reserved', v_now, v_now + make_interval(secs => p_ttl_seconds)
  )
  returning id, status into v_reservation_id, v_status;

  return query select v_reservation_id, v_status, false;
end;
$$;

create or replace function public.commit_intelligent_usage(
  p_reservation_id uuid,
  p_provider_id text,
  p_model text,
  p_input_tokens bigint,
  p_output_tokens bigint
)
returns table (usage_event_id uuid, replayed boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reservation public.intelligent_usage_reservations%rowtype;
  v_event public.intelligent_usage_events%rowtype;
  v_now timestamptz := clock_timestamp();
  v_event_id uuid;
begin
  if (select auth.role()) is distinct from 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  if p_reservation_id is null
    or p_provider_id is null
    or char_length(trim(p_provider_id)) not between 1 and 80
    or p_model is null
    or char_length(trim(p_model)) not between 1 and 160
    or p_input_tokens is null or p_input_tokens not between 0 and 9007199254740991
    or p_output_tokens is null or p_output_tokens not between 0 and 9007199254740991
  then
    raise exception 'invalid_usage_commit' using errcode = '22023';
  end if;

  select r.* into v_reservation
  from public.intelligent_usage_reservations r
  where r.id = p_reservation_id
  for update;

  if not found then
    raise exception 'usage_reservation_not_found' using errcode = 'P0002';
  end if;
  v_now := clock_timestamp();

  select e.* into v_event
  from public.intelligent_usage_events e
  where e.reservation_id = p_reservation_id;

  if found then
    if v_event.provider_id <> p_provider_id
      or v_event.model <> p_model
      or v_event.input_tokens <> p_input_tokens
      or v_event.output_tokens <> p_output_tokens
    then
      raise exception 'usage_commit_conflict' using errcode = 'P0001';
    end if;
    return query select v_event.id, true;
    return;
  end if;

  -- Expiry stops a reservation counting as in-flight, but a provider call that
  -- finishes late must still be committed so its real usage is never discarded.
  if v_reservation.status not in ('reserved', 'reconciliation_required') then
    raise exception 'usage_reservation_not_active' using errcode = 'P0001';
  end if;
  if v_reservation.provider_id <> p_provider_id or v_reservation.model <> p_model then
    raise exception 'usage_provider_model_mismatch' using errcode = 'P0001';
  end if;

  insert into public.intelligent_usage_events (
    reservation_id, owner_id, workspace_id, conversation_id,
    provider_id, model, input_tokens, output_tokens, created_at
  ) values (
    v_reservation.id, v_reservation.owner_id, v_reservation.workspace_id,
    v_reservation.conversation_id, p_provider_id, p_model,
    p_input_tokens, p_output_tokens, v_now
  ) returning id into v_event_id;

  update public.intelligent_usage_reservations
    set status = 'committed', completed_at = v_now
  where id = p_reservation_id;

  return query select v_event_id, false;
end;
$$;

create or replace function public.mark_intelligent_usage_uncertain(p_reservation_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.role()) is distinct from 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  update public.intelligent_usage_reservations
  set status = 'reconciliation_required'
  where id = p_reservation_id
    and status in ('reserved', 'reconciliation_required');

  return found;
end;
$$;

create or replace function public.release_intelligent_usage(p_reservation_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := clock_timestamp();
begin
  if (select auth.role()) is distinct from 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  update public.intelligent_usage_reservations
  set status = case
        when status = 'reserved' and expires_at <= v_now then 'expired'
        else 'released'
      end,
      completed_at = v_now
  where id = p_reservation_id
    and status in ('reserved', 'reconciliation_required');

  return found;
end;
$$;

revoke all on function public.reserve_intelligent_usage(uuid, uuid, uuid, text, text, text, integer, bigint, integer, integer)
  from public, anon, authenticated, service_role;
revoke all on function public.commit_intelligent_usage(uuid, text, text, bigint, bigint)
  from public, anon, authenticated, service_role;
revoke all on function public.release_intelligent_usage(uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.mark_intelligent_usage_uncertain(uuid)
  from public, anon, authenticated, service_role;

grant execute on function public.reserve_intelligent_usage(uuid, uuid, uuid, text, text, text, integer, bigint, integer, integer)
  to service_role;
grant execute on function public.commit_intelligent_usage(uuid, text, text, bigint, bigint)
  to service_role;
grant execute on function public.release_intelligent_usage(uuid)
  to service_role;
grant execute on function public.mark_intelligent_usage_uncertain(uuid)
  to service_role;
