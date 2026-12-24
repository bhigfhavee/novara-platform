-- Read-only account-specific quota snapshot. Existing reservation enforcement is unchanged.
create function public.intelligent_personal_usage_snapshot(p_owner_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
with policy as (
 select p.* from public.intelligent_usage_policies p
 where p.subject_type='user' and p.subject_id=p_owner_id and p.enabled
 and p.effective_at<=now() and (p.expires_at is null or p.expires_at>now())
), events as (
 select count(*) n,coalesce(sum(e.input_tokens),0) input,coalesce(sum(e.output_tokens),0) output,min(e.created_at) oldest
 from public.intelligent_usage_events e join policy p on true
 where e.owner_id=p_owner_id and e.created_at>=now()-make_interval(secs=>p.window_seconds)
), active as (
 select count(*) n,coalesce(sum(r.reserved_input_tokens),0) input,coalesce(sum(r.requested_output_tokens),0) output,
 count(*) filter(where r.status='reconciliation_required') uncertain,min(r.expires_at) filter(where r.status='reserved') expiry
 from public.intelligent_usage_reservations r where r.owner_id=p_owner_id
 and (r.status='reconciliation_required' or (r.status='reserved' and r.expires_at>now()))
), searches as (
 select count(*) n,min(created_at) oldest from public.intelligent_search_attempts
 where owner_id=p_owner_id and created_at>now()-interval '1 day'
)
select jsonb_build_object('asOf',now(),'personal',(select jsonb_build_object(
 'requestsRemaining',greatest(0,p.max_requests-e.n-a.n),'requestsLimit',p.max_requests,
 'inputRemaining',greatest(0,p.max_input_tokens-e.input-a.input),'inputLimit',p.max_input_tokens,
 'outputRemaining',greatest(0,p.max_output_tokens-e.output-a.output),'outputLimit',p.max_output_tokens,
 'active',a.n,'uncertain',a.uncertain,'windowSeconds',p.window_seconds,
 'nextCommittedRecovery',e.oldest+make_interval(secs=>p.window_seconds),'nextReservationExpiry',a.expiry)
 from policy p cross join events e cross join active a),
 'search', (select jsonb_build_object('remaining',greatest(0,5-n),'limit',5,'nextRecovery',oldest+interval '1 day') from searches))
where (select auth.role())='service_role' and p_owner_id is not null;
$$;
revoke all on function public.intelligent_personal_usage_snapshot(uuid) from public,anon,authenticated,service_role;
grant execute on function public.intelligent_personal_usage_snapshot(uuid) to service_role;
