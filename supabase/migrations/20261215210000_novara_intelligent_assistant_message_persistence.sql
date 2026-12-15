-- Assistant responses are persisted only after their usage reservation is committed.
-- The reservation ID provides an idempotency key across retries and prevents
-- assistant messages from being written without a corresponding usage event.

-- User prompts remain capped at 12,000 characters by RLS. Assistant output
-- can be larger because token-to-character ratios vary by provider/model.
alter table public.intelligent_messages
  drop constraint intelligent_messages_content_check;

alter table public.intelligent_messages
  add constraint intelligent_messages_content_length_check
  check (char_length(trim(content)) between 1 and 64000);

alter table public.intelligent_messages
  add column usage_reservation_id uuid
  references public.intelligent_usage_reservations(id)
  on delete cascade;

create unique index intelligent_messages_usage_reservation_unique
  on public.intelligent_messages(usage_reservation_id)
  where usage_reservation_id is not null;

alter table public.intelligent_messages
  add constraint intelligent_messages_role_reservation_check
  check (
    (role = 'user' and usage_reservation_id is null)
    or (role = 'assistant' and usage_reservation_id is not null and model is not null)
  );

drop policy if exists "Owners can add user messages to their Intelligent conversations"
  on public.intelligent_messages;

create policy "Owners can add user messages to their Intelligent conversations"
  on public.intelligent_messages for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and role = 'user'
    and model is null
    and input_tokens is null
    and output_tokens is null
    and usage_reservation_id is null
    and char_length(trim(content)) between 1 and 12000
    and exists (
      select 1 from public.intelligent_conversations c
      where c.id = intelligent_messages.conversation_id
        and c.owner_id = (select auth.uid())
    )
  );

-- The privileged server path must use the restricted RPC, not direct table writes.
revoke all privileges on public.intelligent_messages from service_role;

create or replace function public.append_intelligent_assistant_message(
  p_reservation_id uuid,
  p_content text
)
returns table (message_id uuid, replayed boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reservation public.intelligent_usage_reservations%rowtype;
  v_existing public.intelligent_messages%rowtype;
  v_message_id uuid;
begin
  if (select auth.role()) is distinct from 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  if p_reservation_id is null
    or p_content is null
    or char_length(trim(p_content)) not between 1 and 64000
  then
    raise exception 'invalid_assistant_message' using errcode = '22023';
  end if;

  select r.* into v_reservation
  from public.intelligent_usage_reservations r
  where r.id = p_reservation_id
  for update;

  if not found then
    raise exception 'usage_reservation_not_found' using errcode = 'P0002';
  end if;

  if v_reservation.status <> 'committed' then
    raise exception 'usage_not_committed' using errcode = 'P0001';
  end if;

  if not exists (
    select 1
    from public.intelligent_usage_events e
    where e.reservation_id = v_reservation.id
  ) then
    raise exception 'usage_event_missing' using errcode = 'P0001';
  end if;

  select m.* into v_existing
  from public.intelligent_messages m
  where m.usage_reservation_id = v_reservation.id
  for update;

  if found then
    if v_existing.owner_id <> v_reservation.owner_id
      or v_existing.conversation_id <> v_reservation.conversation_id
      or v_existing.model is distinct from v_reservation.model
      or v_existing.content <> p_content
    then
      raise exception 'assistant_message_conflict' using errcode = 'P0001';
    end if;

    return query select v_existing.id, true;
    return;
  end if;

  if not exists (
    select 1
    from public.intelligent_conversations c
    where c.id = v_reservation.conversation_id
      and c.owner_id = v_reservation.owner_id
  ) then
    raise exception 'conversation_unavailable' using errcode = 'P0001';
  end if;

  insert into public.intelligent_messages (
    conversation_id, owner_id, role, content, model, usage_reservation_id
  ) values (
    v_reservation.conversation_id,
    v_reservation.owner_id,
    'assistant',
    p_content,
    v_reservation.model,
    v_reservation.id
  )
  returning id into v_message_id;

  return query select v_message_id, false;
end;
$$;

revoke all on function public.append_intelligent_assistant_message(uuid, text)
  from public, anon, authenticated, service_role;
grant execute on function public.append_intelligent_assistant_message(uuid, text)
  to service_role;

create or replace function public.finalize_intelligent_response(
  p_reservation_id uuid,
  p_provider_id text,
  p_model text,
  p_input_tokens bigint,
  p_output_tokens bigint,
  p_content text
)
returns table (usage_event_id uuid, message_id uuid, replayed boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usage_event_id uuid;
  v_commit_replayed boolean;
  v_message_id uuid;
  v_message_replayed boolean;
begin
  if (select auth.role()) is distinct from 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  -- Both operations run in this transaction. If message persistence fails,
  -- the usage commit is rolled back as well; callers retry with the same key.
  select c.usage_event_id, c.replayed
    into v_usage_event_id, v_commit_replayed
  from public.commit_intelligent_usage(
    p_reservation_id, p_provider_id, p_model, p_input_tokens, p_output_tokens
  ) c;

  select m.message_id, m.replayed
    into v_message_id, v_message_replayed
  from public.append_intelligent_assistant_message(p_reservation_id, p_content) m;

  return query select
    v_usage_event_id,
    v_message_id,
    (v_commit_replayed and v_message_replayed);
end;
$$;

revoke all on function public.finalize_intelligent_response(uuid, text, text, bigint, bigint, text)
  from public, anon, authenticated, service_role;
grant execute on function public.finalize_intelligent_response(uuid, text, text, bigint, bigint, text)
  to service_role;
