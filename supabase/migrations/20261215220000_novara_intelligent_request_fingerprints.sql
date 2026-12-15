-- Bind an idempotency key to the exact request payload and enforce a
-- provider/model-wide token budget before any new provider request is started.
-- No global budget rows are seeded: generation remains fail-closed.

create table public.intelligent_usage_request_fingerprints (
  reservation_id uuid primary key
    references public.intelligent_usage_reservations(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  request_fingerprint text not null
    check (request_fingerprint ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);

create table public.intelligent_provider_budgets (
  provider_id text not null check (char_length(trim(provider_id)) between 1 and 80),
  model text not null check (char_length(trim(model)) between 1 and 160),
  budget_version text not null check (char_length(trim(budget_version)) between 1 and 64),
  approved_by uuid not null,
  approved_at timestamptz not null,
  window_seconds integer not null check (window_seconds between 1 and 2592000),
  max_requests integer not null check (max_requests > 0),
  max_input_tokens bigint not null check (max_input_tokens between 1 and 9007199254740991),
  max_output_tokens bigint not null check (max_output_tokens between 1 and 9007199254740991),
  max_concurrent_requests integer not null check (max_concurrent_requests > 0),
  enabled boolean not null default false,
  effective_at timestamptz not null default now(),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (provider_id, model, budget_version),
  constraint intelligent_provider_budget_expiry_check
    check (expires_at is null or expires_at > effective_at),
  constraint intelligent_provider_budget_approval_check
    check (not enabled or (approved_by is not null and approved_at is not null))
);

create unique index intelligent_provider_one_enabled_budget
  on public.intelligent_provider_budgets(provider_id, model)
  where enabled;

create index intelligent_usage_events_provider_model_window_idx
  on public.intelligent_usage_events(provider_id, model, created_at desc);
create index intelligent_usage_reservations_provider_model_active_idx
  on public.intelligent_usage_reservations(provider_id, model, expires_at)
  where status in ('reserved', 'reconciliation_required');

alter table public.intelligent_usage_request_fingerprints enable row level security;
alter table public.intelligent_provider_budgets enable row level security;

revoke all privileges on public.intelligent_usage_request_fingerprints,
  public.intelligent_provider_budgets
  from public, anon, authenticated, service_role;

create or replace function public.reserve_intelligent_usage_v2(
  p_owner_id uuid,
  p_workspace_id uuid,
  p_conversation_id uuid,
  p_provider_id text,
  p_model text,
  p_idempotency_key text,
  p_prompt_characters integer,
  p_reserved_input_tokens bigint,
  p_requested_output_tokens integer,
  p_request_fingerprint text,
  p_ttl_seconds integer default 120
)
returns table (reservation_id uuid, reservation_status text, replayed boolean)
language plpgsql
security definer
set search_path = ''
as $$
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

  -- The existing reservation RPC serializes owner/idempotency-key reuse.
  -- This wrapper shares its transaction and stores/verifies the fingerprint.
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

  -- A provider/model budget is a platform-wide ceiling. Locking its policy row
  -- serializes new reservations across all users and workspaces.
  if not v_replayed then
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

    select count(*)::bigint,
      coalesce(sum(u.input_tokens), 0)::bigint,
      coalesce(sum(u.output_tokens), 0)::bigint
    into v_requests, v_input_tokens, v_output_tokens
    from (
      select e.input_tokens, e.output_tokens
      from public.intelligent_usage_events e
      where e.provider_id = p_provider_id
        and e.model = p_model
        and e.created_at >= v_window_start
      union all
      select r.reserved_input_tokens, r.requested_output_tokens::bigint
      from public.intelligent_usage_reservations r
      where r.provider_id = p_provider_id
        and r.model = p_model
        and r.id <> v_reservation_id
        and (
          r.status = 'reconciliation_required'
          or (r.status = 'reserved' and r.expires_at > v_now)
        )
    ) u;

    select count(*)::bigint into v_in_flight
    from public.intelligent_usage_reservations r
    where r.provider_id = p_provider_id
      and r.model = p_model
      and r.id <> v_reservation_id
      and (
        r.status = 'reconciliation_required'
        or (r.status = 'reserved' and r.expires_at > v_now)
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
$$;

revoke all on function public.reserve_intelligent_usage_v2(
  uuid, uuid, uuid, text, text, text, integer, bigint, integer, text, integer
) from public, anon, authenticated, service_role;

grant execute on function public.reserve_intelligent_usage_v2(
  uuid, uuid, uuid, text, text, text, integer, bigint, integer, text, integer
) to service_role;
