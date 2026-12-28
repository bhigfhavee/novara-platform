-- Only pre-approved, verified addresses can claim the development allowance.
-- No auth.users trigger: signup and password recovery never depend on AI.
create schema if not exists novara_private;
revoke all on schema novara_private from public, anon, authenticated;
create table novara_private.preview_invites (
  email text primary key check (email = lower(btrim(email)) and email <> ''),
  approved_by uuid not null,
  approved_at timestamptz not null default now(),
  expires_at timestamptz not null check (expires_at > approved_at),
  claimed_at timestamptz
);
revoke all on novara_private.preview_invites from public, anon, authenticated;
alter table novara_private.preview_invites enable row level security;

create function novara_private.enroll_preview_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  invitation novara_private.preview_invites%rowtype;
begin
  if (select auth.uid()) is distinct from new.owner_id or new.workspace_id is not null then
    return new;
  end if;
  select i.* into invitation
    from novara_private.preview_invites i
    join auth.users u on lower(btrim(u.email)) = i.email
    where u.id = new.owner_id and u.email_confirmed_at is not null
      and u.deleted_at is null and not coalesce(u.is_anonymous,false)
      and i.approved_at <= now() and i.expires_at > now() and i.claimed_at is null
    for update of i;
  if not found or exists (select 1 from public.intelligent_usage_policies
    where subject_type='user' and subject_id=new.owner_id) then
    return new;
  end if;
  insert into public.intelligent_usage_policies
    (subject_type,subject_id,policy_version,approved_by,approved_at,window_seconds,
     max_requests,max_input_tokens,max_output_tokens,max_concurrent_requests,
     max_prompt_characters,max_output_tokens_per_request,enabled,effective_at,expires_at)
  values ('user', new.owner_id,'invited-preview-v1',invitation.approved_by,
    invitation.approved_at,86400,3,12000,1536,1,4000,512,true,now(),invitation.expires_at)
  on conflict do nothing;
  if found then
    update novara_private.preview_invites set claimed_at=now() where email=invitation.email;
  end if;
  return new;
end;
$$;
revoke all on function novara_private.enroll_preview_user() from public, anon, authenticated;
create trigger enroll_preview_user after insert on public.intelligent_conversations
  for each row execute function novara_private.enroll_preview_user();
