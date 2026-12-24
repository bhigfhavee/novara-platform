begin;
select plan(4);
select ok(has_function_privilege('service_role','public.intelligent_personal_usage_snapshot(uuid)','EXECUTE'),'service can read snapshot');
select ok(not has_function_privilege('authenticated','public.intelligent_personal_usage_snapshot(uuid)','EXECUTE'),'authenticated cannot call privileged snapshot');
select ok(not has_function_privilege('anon','public.intelligent_personal_usage_snapshot(uuid)','EXECUTE'),'anonymous cannot call snapshot');
select is(public.intelligent_personal_usage_snapshot(null),null::jsonb,'null owner returns no snapshot');
select * from finish();
rollback;
