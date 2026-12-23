-- Conversation deletion and reservation creation serialize on the conversation row.
-- Accounting tables deliberately retain opaque conversation identifiers.
create function public.guard_intelligent_reservation_conversation()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
 perform 1 from public.intelligent_conversations where id=new.conversation_id and owner_id=new.owner_id for key share;
 if not found then raise exception 'conversation_scope_mismatch' using errcode='42501'; end if;
 return new;
end $$;
revoke all on function public.guard_intelligent_reservation_conversation() from public,anon,authenticated,service_role;
create trigger intelligent_reservation_conversation_guard before insert on public.intelligent_usage_reservations
for each row execute function public.guard_intelligent_reservation_conversation();

create function public.guard_intelligent_conversation_delete()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
 if exists(select 1 from public.intelligent_usage_reservations where conversation_id=old.id and owner_id=old.owner_id and status in ('reserved','reconciliation_required')) then
 raise exception 'conversation_generation_active' using errcode='P0001';
 end if;
 return old;
end $$;
revoke all on function public.guard_intelligent_conversation_delete() from public,anon,authenticated,service_role;
create trigger intelligent_conversation_delete_guard before delete on public.intelligent_conversations
for each row execute function public.guard_intelligent_conversation_delete();
