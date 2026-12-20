-- Add the approved vision model under the existing provider-wide private-test ceiling.
-- Serialize reservations across models and aggregate usage by provider so adding a
-- vision model cannot multiply the approved provider budget.

insert into public.intelligent_provider_budgets (
  provider_id, model, budget_version, approved_by, approved_at,
  window_seconds, max_requests, max_input_tokens, max_output_tokens,
  max_concurrent_requests, enabled, effective_at, expires_at
)
select
  source.provider_id,
  '@cf/qwen/qwen3.8-27b',
  source.budget_version,
  source.approved_by,
  source.approved_at,
  source.window_seconds,
  source.max_requests,
  source.max_input_tokens,
  source.max_output_tokens,
  source.max_concurrent_requests,
  source.enabled,
  clock_timestamp(),
  null
from public.intelligent_provider_budgets source
where source.provider_id = 'cloudflare-workers-ai'
  and source.model = '@cf/meta/llama-3.3-70b-instruct-fp8-fast'
  and source.enabled
  and source.effective_at <= clock_timestamp()
  and (source.expires_at is null or source.expires_at > clock_timestamp())
order by source.effective_at desc
limit 1
on conflict (provider_id, model, budget_version) do nothing;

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
as $function$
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
          r.status = 'reconciliation_required'
          or (r.status = 'reserved' and r.expires_at > v_now)
        )
    ) u;

    select count(*)::bigint into v_in_flight
    from public.intelligent_usage_reservations r
    where r.provider_id = p_provider_id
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
$function$;
