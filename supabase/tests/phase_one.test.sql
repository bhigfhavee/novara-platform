begin;
create extension if not exists pgtap with schema extensions;
select plan(17);
insert into auth.users (id,email,email_confirmed_at)
values ('cab00a10-0000-4000-8000-000000000001','phase1@example.invalid',now());
insert into novara_private.preview_invites (email,approved_by,expires_at)
values ('phase1@example.invalid','cab00a10-0000-4000-8000-000000000002',now()+interval '1 day');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"cab00a10-0000-4000-8000-000000000001"}',true);
insert into public.intelligent_conversations (id,owner_id)
values ('cab00a10-0000-4000-8000-000000000003','cab00a10-0000-4000-8000-000000000001');
select is((select max_requests from public.intelligent_usage_policies where subject_id='cab00a10-0000-4000-8000-000000000001' and enabled),3,'confirmed invite gets small budget');
select ok((select claimed_at is not null from novara_private.preview_invites where email='phase1@example.invalid'),'single use');
select ok(not has_table_privilege('authenticated','novara_private.preview_invites','INSERT'),'clients cannot invite themselves');
select ok(not has_function_privilege('authenticated','public.reserve_intelligent_usage_v2(uuid,uuid,uuid,text,text,text,integer,bigint,integer,text,integer)','EXECUTE'),'server-only reservation');
insert into public.intelligent_provider_budgets (provider_id,model,budget_version,approved_by,approved_at,window_seconds,max_requests,max_input_tokens,max_output_tokens,max_concurrent_requests,enabled)
values ('phase1-mock','test','qa','cab00a10-0000-4000-8000-000000000002',now(),86400,2,20000,5000,1,true);
select set_config('request.jwt.claims','{"role":"service_role"}',true);
create function pg_temp.attempt(k text) returns text language sql as $$
 select reservation_status from public.reserve_intelligent_usage_v2(
 'cab00a10-0000-4000-8000-000000000001',null,'cab00a10-0000-4000-8000-000000000003',
 'phase1-mock','test',k,5,100::bigint,100,repeat('a',64),120);
$$;
select is(pg_temp.attempt('phase-one-01'),'reserved','first call');
select ok(public.mark_intelligent_usage_uncertain((select id from public.intelligent_usage_reservations where provider_id='phase1-mock')),'timeout');
select throws_ok($$select pg_temp.attempt('phase-one-02')$$,'P0001','user_usage_limit_exceeded','live lease still blocks');
update public.intelligent_usage_reservations set created_at=now()-interval '5 minutes',expires_at=now()-interval '3 minutes' where provider_id='phase1-mock';
select is(pg_temp.attempt('phase-one-01'),'reconciliation_required','old key never calls provider again');
select is(public.intelligent_personal_usage_snapshot('cab00a10-0000-4000-8000-000000000001')#>>'{personal,requestsRemaining}','2','expired hold still costs one request');
select is(pg_temp.attempt('phase-one-02'),'reserved','next request obtains slot');
select is(public.intelligent_personal_usage_snapshot('cab00a10-0000-4000-8000-000000000001')#>>'{personal,active}','1','only live lease is active');
select throws_ok($$delete from public.intelligent_conversations where id='cab00a10-0000-4000-8000-000000000003'$$,'P0001','conversation_generation_active','active request protects saved chat');
update public.intelligent_usage_reservations set created_at=now()-interval '30 minutes',expires_at=now()-interval '28 minutes' where provider_id='phase1-mock';
select lives_ok($$delete from public.intelligent_conversations where id='cab00a10-0000-4000-8000-000000000003'$$,'stale lease cannot prevent deletion indefinitely');
select is((select count(*)::int from public.intelligent_usage_reservations where provider_id='phase1-mock'),2,'deletion retains both ledger entries');
select is(public.intelligent_personal_usage_snapshot('cab00a10-0000-4000-8000-000000000001')#>>'{personal,requestsRemaining}','2','uncertain spend remains counted after deletion');

insert into auth.users(id,email) values ('cab00a10-0000-4000-8000-000000000004','pending@example.invalid');
insert into novara_private.preview_invites(email,approved_by,expires_at)
values ('pending@example.invalid','cab00a10-0000-4000-8000-000000000002',now()+interval '1 day');
select set_config('request.jwt.claims','{"role":"authenticated","sub":"cab00a10-0000-4000-8000-000000000004"}',true);
insert into public.intelligent_conversations(owner_id) values ('cab00a10-0000-4000-8000-000000000004');
select is((select count(*)::int from public.intelligent_usage_policies where subject_id='cab00a10-0000-4000-8000-000000000004'),0,'unconfirmed email cannot claim access');
update auth.users set email_confirmed_at=now(), email='uninvited@example.invalid' where id='cab00a10-0000-4000-8000-000000000004';
insert into public.intelligent_conversations(owner_id) values ('cab00a10-0000-4000-8000-000000000004');
select is((select count(*)::int from public.intelligent_usage_policies where subject_id='cab00a10-0000-4000-8000-000000000004'),0,'uninvited verified account cannot claim access');
select * from finish();
rollback;