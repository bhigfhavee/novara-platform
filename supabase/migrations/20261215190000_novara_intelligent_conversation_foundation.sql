-- NOVARA Intelligent conversation persistence foundation.
-- Conversations are private to their creator. A workspace association is optional
-- and never grants workspace members access to another user's conversation.

create table if not exists public.intelligent_conversations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  workspace_id uuid references public.workspaces(id) on delete set null,
  title text not null default 'New conversation'
    check (char_length(trim(title)) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint intelligent_conversations_id_owner_unique unique (id, owner_id)
);

create table if not exists public.intelligent_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.intelligent_conversations(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(trim(content)) between 1 and 12000),
  model text,
  input_tokens integer check (input_tokens is null or input_tokens >= 0),
  output_tokens integer check (output_tokens is null or output_tokens >= 0),
  created_at timestamptz not null default now(),
  constraint intelligent_messages_owner_conversation_fk
    foreign key (conversation_id, owner_id)
    references public.intelligent_conversations(id, owner_id)
    on delete cascade
);

create index if not exists intelligent_conversations_owner_updated_idx
  on public.intelligent_conversations(owner_id, updated_at desc);
create index if not exists intelligent_messages_conversation_created_idx
  on public.intelligent_messages(conversation_id, created_at);

alter table public.intelligent_conversations enable row level security;
alter table public.intelligent_messages enable row level security;

revoke all privileges on public.intelligent_conversations from anon, authenticated;
revoke all privileges on public.intelligent_messages from anon, authenticated;
grant select, insert, delete on public.intelligent_conversations to authenticated;
grant update(title, updated_at) on public.intelligent_conversations to authenticated;
grant select, delete on public.intelligent_messages to authenticated;
grant insert (conversation_id, owner_id, role, content)
  on public.intelligent_messages to authenticated;

create policy "Owners can read their Intelligent conversations"
  on public.intelligent_conversations for select to authenticated
  using (owner_id = (select auth.uid()));

create policy "Users can create their own Intelligent conversations"
  on public.intelligent_conversations for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and (
      workspace_id is null
      or exists (
        select 1 from public.workspace_members wm
        where wm.workspace_id = intelligent_conversations.workspace_id
          and wm.user_id = (select auth.uid())
      )
    )
  );

create policy "Owners can update their Intelligent conversations"
  on public.intelligent_conversations for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and (
      workspace_id is null
      or exists (
        select 1 from public.workspace_members wm
        where wm.workspace_id = intelligent_conversations.workspace_id
          and wm.user_id = (select auth.uid())
      )
    )
  );

create policy "Owners can delete their Intelligent conversations"
  on public.intelligent_conversations for delete to authenticated
  using (owner_id = (select auth.uid()));

create policy "Owners can read their Intelligent messages"
  on public.intelligent_messages for select to authenticated
  using (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.intelligent_conversations c
      where c.id = intelligent_messages.conversation_id
        and c.owner_id = (select auth.uid())
    )
  );

-- Authenticated clients may submit only user-authored prompts. Assistant
-- messages and provider usage metadata must come from a trusted server path.
create policy "Owners can add user messages to their Intelligent conversations"
  on public.intelligent_messages for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and role = 'user'
    and model is null
    and input_tokens is null
    and output_tokens is null
    and exists (
      select 1 from public.intelligent_conversations c
      where c.id = intelligent_messages.conversation_id
        and c.owner_id = (select auth.uid())
    )
  );

create policy "Owners can delete their Intelligent messages"
  on public.intelligent_messages for delete to authenticated
  using (owner_id = (select auth.uid()));

-- The service role does not need table-maintenance privileges.
revoke truncate, references, trigger, maintain
  on public.intelligent_conversations, public.intelligent_messages
  from service_role;

-- Keep the conversation list ordered by recent activity without granting
-- authenticated users direct message-update privileges.
create or replace function public.touch_intelligent_conversation_on_message()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.intelligent_conversations
  set updated_at = now()
  where id = new.conversation_id
    and owner_id = new.owner_id;
  return new;
end;
$$;

create trigger intelligent_messages_touch_conversation
after insert on public.intelligent_messages
for each row execute function public.touch_intelligent_conversation_on_message();
