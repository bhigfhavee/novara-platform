-- Keep the original RPC signatures, service-only grants and row locks.
-- "Uncertain" is a billing state. Only a live lease is executing. Keep the
-- full token reservation through one complete window after its deadline.
-- Never retry, release or book an invented usage event on the user's behalf.

CREATE OR REPLACE FUNCTION public.reserve_intelligent_usage(p_owner_id uuid, p_workspace_id uuid, p_conversation_id uuid, p_provider_id text, p_model text, p_idempotency_key text, p_prompt_characters integer, p_reserved_input_tokens bigint, p_requested_output_tokens integer, p_ttl_seconds integer DEFAULT 120)
 RETURNS TABLE(reservation_id uuid, reservation_status text, replayed boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
        (r.status = 'reconciliation_required' and r.expires_at >= v_window_start)
        or (r.status = 'reserved' and r.expires_at > v_now)
      )
  ) u;

  select count(*)::bigint into v_in_flight
  from public.intelligent_usage_reservations r
  where r.owner_id = p_owner_id
    and (
      r.status in ('reserved','reconciliation_required') and r.expires_at > v_now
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
          (r.status = 'reconciliation_required' and r.expires_at >= v_window_start)
          or (r.status = 'reserved' and r.expires_at > v_now)
        )
    ) u;

    select count(*)::bigint into v_in_flight
    from public.intelligent_usage_reservations r
    where r.workspace_id = p_workspace_id
      and (
        r.status in ('reserved','reconciliation_required') and r.expires_at > v_now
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
$function$;

CREATE OR REPLACE FUNCTION public.reserve_intelligent_usage_v2(p_owner_id uuid, p_workspace_id uuid, p_conversation_id uuid, p_provider_id text, p_model text, p_idempotency_key text, p_prompt_characters integer, p_reserved_input_tokens bigint, p_requested_output_tokens integer, p_request_fingerprint text, p_ttl_seconds integer DEFAULT 120)
 RETURNS TABLE(reservation_id uuid, reservation_status text, replayed boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_reservation_id uuid;
  v_reservation_status text;
  v_replayed boolean;
  v_existing_fingerprint text;
  v_budget public.intelligent_provider_budgets%rowtype;
  v_now timestamptz;
  v_window_start timestamptz;
  v_requests bigint;
  v_input_tokens bigint;
  v_output_tokens bigint;
  v_in_flight bigint;
begin
  if (select auth.role()) is distinct from 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  if p_request_fingerprint is null
    or p_request_fingerprint !~ '^[0-9a-f]{64}$'
  then
    raise exception 'invalid_request_fingerprint' using errcode = '22023';
  end if;

  select r.reservation_id, r.reservation_status, r.replayed
    into v_reservation_id, v_reservation_status, v_replayed
  from public.reserve_intelligent_usage(
    p_owner_id,
    p_workspace_id,
    p_conversation_id,
    p_provider_id,
    p_model,
    p_idempotency_key,
    p_prompt_characters,
    p_reserved_input_tokens,
    p_requested_output_tokens,
    p_ttl_seconds
  ) r;

  select f.request_fingerprint into v_existing_fingerprint
  from public.intelligent_usage_request_fingerprints f
  where f.reservation_id = v_reservation_id
  for update;

  if found then
    if v_existing_fingerprint <> p_request_fingerprint then
      raise exception 'idempotency_key_conflict' using errcode = 'P0001';
    end if;
  else
    if v_replayed then
      raise exception 'usage_request_fingerprint_missing' using errcode = 'P0001';
    end if;

    insert into public.intelligent_usage_request_fingerprints (
      reservation_id, owner_id, request_fingerprint
    ) values (
      v_reservation_id, p_owner_id, p_request_fingerprint
    );
  end if;

  if not v_replayed then
    -- One lock per provider prevents cross-model races against the shared ceiling.
    perform pg_advisory_xact_lock(
      hashtextextended('novara-intelligent-provider-budget:' || p_provider_id, 0)
    );

    select b.* into v_budget
    from public.intelligent_provider_budgets b
    where b.provider_id = p_provider_id
      and b.model = p_model
      and b.enabled
      and b.effective_at <= clock_timestamp()
      and (b.expires_at is null or b.expires_at > clock_timestamp())
    for update;

    if not found then
      raise exception 'provider_budget_unavailable' using errcode = 'P0001';
    end if;

    v_now := clock_timestamp();
    if not v_budget.enabled
      or v_budget.effective_at > v_now
      or (v_budget.expires_at is not null and v_budget.expires_at <= v_now)
    then
      raise exception 'provider_budget_unavailable' using errcode = 'P0001';
    end if;

    v_window_start := v_now - make_interval(secs => v_budget.window_seconds);

    -- Provider-level limits are shared across every model using this provider.
    select count(*)::bigint,
      coalesce(sum(u.input_tokens), 0)::bigint,
      coalesce(sum(u.output_tokens), 0)::bigint
    into v_requests, v_input_tokens, v_output_tokens
    from (
      select e.input_tokens, e.output_tokens
      from public.intelligent_usage_events e
      where e.provider_id = p_provider_id
        and e.created_at >= v_window_start
      union all
      select r.reserved_input_tokens, r.requested_output_tokens::bigint
      from public.intelligent_usage_reservations r
      where r.provider_id = p_provider_id
        and r.id <> v_reservation_id
        and (
          (r.status = 'reconciliation_required' and r.expires_at >= v_window_start)
          or (r.status = 'reserved' and r.expires_at > v_now)
        )
    ) u;

    select count(*)::bigint into v_in_flight
    from public.intelligent_usage_reservations r
    where r.provider_id = p_provider_id
      and r.id <> v_reservation_id
      and (
        r.status in ('reserved','reconciliation_required') and r.expires_at > v_now
      );

    if v_requests + 1 > v_budget.max_requests
      or v_input_tokens + p_reserved_input_tokens > v_budget.max_input_tokens
      or v_output_tokens + p_requested_output_tokens > v_budget.max_output_tokens
      or v_in_flight >= v_budget.max_concurrent_requests
    then
      raise exception 'provider_budget_limit_exceeded' using errcode = 'P0001';
    end if;
  end if;

  return query select v_reservation_id, v_reservation_status, v_replayed;
end;
$function$;

CREATE OR REPLACE FUNCTION public.intelligent_personal_usage_snapshot(p_owner_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
with policy as (
 select p.* from public.intelligent_usage_policies p
 where p.subject_type='user' and p.subject_id=p_owner_id and p.enabled
 and p.effective_at<=now() and (p.expires_at is null or p.expires_at>now())
), events as (
 select count(*) n,coalesce(sum(e.input_tokens),0) input,coalesce(sum(e.output_tokens),0) output,min(e.created_at) oldest
 from public.intelligent_usage_events e join policy p on true
 where e.owner_id=p_owner_id and e.created_at>=now()-make_interval(secs=>p.window_seconds)
), active as (
 select count(*) n,count(*) filter(where r.expires_at>now()) executing,
 coalesce(sum(r.reserved_input_tokens),0) input,coalesce(sum(r.requested_output_tokens),0) output,
 count(*) filter(where r.status='reconciliation_required') uncertain,min(r.expires_at) filter(where r.expires_at>now()) expiry,
 min(r.expires_at) filter(where r.status='reconciliation_required') held_until
 from public.intelligent_usage_reservations r where r.owner_id=p_owner_id
 and ((r.status='reconciliation_required' and r.expires_at>=now()-make_interval(secs=>(select window_seconds from policy))) or (r.status='reserved' and r.expires_at>now()))
), searches as (
 select count(*) n,min(created_at) oldest from public.intelligent_search_attempts
 where owner_id=p_owner_id and created_at>now()-interval '1 day'
)
select jsonb_build_object('asOf',now(),'personal',(select jsonb_build_object(
 'requestsRemaining',greatest(0,p.max_requests-e.n-a.n),'requestsLimit',p.max_requests,
 'inputRemaining',greatest(0,p.max_input_tokens-e.input-a.input),'inputLimit',p.max_input_tokens,
 'outputRemaining',greatest(0,p.max_output_tokens-e.output-a.output),'outputLimit',p.max_output_tokens,
 'active',a.executing,'uncertain',a.uncertain,'windowSeconds',p.window_seconds,
 'nextCommittedRecovery',least(e.oldest,a.held_until)+make_interval(secs=>p.window_seconds),'nextReservationExpiry',a.expiry)
 from policy p cross join events e cross join active a),
 'search', (select jsonb_build_object('remaining',greatest(0,5-n),'limit',5,'nextRecovery',oldest+interval '1 day') from searches))
where (select auth.role())='service_role' and p_owner_id is not null;
$function$;

-- The server request has a 60 second ceiling. Allow another five minutes
-- after the lease for late persistence before permitting user-initiated
-- deletion. Reservation and search records survive conversation deletion.
create or replace function public.guard_intelligent_conversation_delete()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.intelligent_usage_reservations r
    where r.conversation_id=old.id and r.owner_id=old.owner_id
      and r.status in ('reserved','reconciliation_required')
      and r.expires_at > clock_timestamp() - interval '5 minutes'
  ) then
    raise exception 'conversation_generation_active' using errcode='P0001';
  end if;
  return old;
end;
$$;
