-- Bind an idempotency key to the exact request payload.
-- The fingerprint table is private to the trusted server RPC path.

create table public.intelligent_usage_request_fingerprints (
  reservation_id uuid primary key
    references public.intelligent_usage_reservations(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  request_fingerprint text not null
    check (request_fingerprint ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now()
);

alter table public.intelligent_usage_request_fingerprints enable row level security;

revoke all privileges on public.intelligent_usage_request_fingerprints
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
  -- This wrapper shares its transaction and stores/verifies the fingerprint
  -- before the reservation can be used to initiate a provider request.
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
    -- An older reservation without a fingerprint must never be reused as if
    -- its request body were known.
    if v_replayed then
      raise exception 'usage_request_fingerprint_missing' using errcode = 'P0001';
    end if;

    insert into public.intelligent_usage_request_fingerprints (
      reservation_id, owner_id, request_fingerprint
    ) values (
      v_reservation_id, p_owner_id, p_request_fingerprint
    );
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
