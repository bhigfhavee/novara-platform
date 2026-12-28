begin;

create extension if not exists pgtap with schema extensions;

select plan(34);

insert into auth.users (id, email) values
  ('51111111-1111-4111-8111-111111111111', 'usage-owner@novara-test.invalid'),
  ('52222222-2222-4222-8222-222222222222', 'usage-other@novara-test.invalid');

insert into public.workspaces (id, name, created_by) values
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'Usage workspace', '51111111-1111-4111-8111-111111111111');
insert into public.workspace_members (workspace_id, user_id, role) values
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', '51111111-1111-4111-8111-111111111111', 'owner');

insert into public.intelligent_conversations (id, owner_id, title) values
  ('eeeeeeee-1111-4111-8111-eeeeeeeeeeee', '51111111-1111-4111-8111-111111111111', 'Private usage thread'),
  ('eeeeeeee-3333-4333-8333-eeeeeeeeeeee', '52222222-2222-4222-8222-222222222222', 'Unmetered user thread');
insert into public.intelligent_conversations (id, owner_id, workspace_id, title) values
  ('eeeeeeee-2222-4222-8222-eeeeeeeeeeee', '51111111-1111-4111-8111-111111111111', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'Workspace usage thread');

insert into public.intelligent_usage_policies (
  subject_type, subject_id, policy_version, approved_by, approved_at, window_seconds, max_requests,
  max_input_tokens, max_output_tokens, max_concurrent_requests,
  max_prompt_characters, max_output_tokens_per_request, enabled
) values (
  'user', '51111111-1111-4111-8111-111111111111', 'test-user-v1', '51111111-1111-4111-8111-111111111111', now(), 3600, 2,
  500, 500, 1, 12000, 256, true
);

select ok(
  (select relrowsecurity from pg_class where oid = 'public.intelligent_usage_policies'::regclass),
  'usage policies have RLS enabled'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.intelligent_usage_reservations'::regclass),
  'usage reservations have RLS enabled'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.intelligent_usage_events'::regclass),
  'usage events have RLS enabled'
);
select ok(
  not has_table_privilege('authenticated', 'public.intelligent_usage_events', 'SELECT'),
  'authenticated clients cannot read the private usage ledger'
);
select ok(
  not has_table_privilege('service_role', 'public.intelligent_usage_events', 'SELECT'),
  'service role cannot bypass the narrow RPC surface with direct table reads'
);
select ok(
  not has_function_privilege('authenticated', 'public.reserve_intelligent_usage(uuid,uuid,uuid,text,text,text,integer,bigint,integer,integer)', 'EXECUTE'),
  'authenticated clients cannot reserve usage directly'
);
select ok(
  not has_function_privilege('authenticated', 'public.commit_intelligent_usage(uuid,text,text,bigint,bigint)', 'EXECUTE'),
  'authenticated clients cannot commit provider usage'
);
select ok(
  not has_function_privilege('authenticated', 'public.release_intelligent_usage(uuid)', 'EXECUTE'),
  'authenticated clients cannot release usage reservations directly'
);
select ok(
  not has_function_privilege('authenticated', 'public.mark_intelligent_usage_uncertain(uuid)', 'EXECUTE'),
  'authenticated clients cannot mark usage reservations uncertain'
);
select ok(
  not has_table_privilege('authenticated', 'public.intelligent_usage_policies', 'INSERT'),
  'authenticated clients cannot create or alter usage policies'
);
select ok(
  not has_table_privilege('service_role', 'public.intelligent_usage_policies', 'INSERT'),
  'service role cannot mutate usage policies outside a reviewed migration'
);
select throws_ok(
  $$
    insert into public.intelligent_usage_policies (
      subject_type, subject_id, policy_version, window_seconds, max_requests,
      max_input_tokens, max_output_tokens, max_concurrent_requests,
      max_prompt_characters, max_output_tokens_per_request, enabled
    ) values (
      'user', '52222222-2222-4222-8222-222222222222', 'unapproved-v1', 3600, 10,
      1000, 1000, 1, 12000, 256, true
    )
  $$,
  '23514', null::text,
  'a usage policy cannot be enabled without approval metadata'
);
select throws_ok(
  $$
    select * from public.reserve_intelligent_usage(
      '51111111-1111-4111-8111-111111111111', null,
      'eeeeeeee-1111-4111-8111-eeeeeeeeeeee', 'google-gemini', 'test-model', 'no-policy-0001',
      100, 100, 100, 120
    )
  $$,
  '42501', null::text,
  'non-service callers cannot invoke the reservation function'
);

set local role service_role;
set local "request.jwt.claim.role" = 'service_role';

select throws_ok(
  $$
    select * from public.reserve_intelligent_usage(
      '52222222-2222-4222-8222-222222222222', null,
      'eeeeeeee-1111-4111-8111-eeeeeeeeeeee', 'google-gemini', 'test-model', 'no-policy-0002',
      100, 100, 100, 120
    )
  $$,
  '42501', null::text,
  'a service caller cannot reserve against a conversation owned by another user'
);

select throws_ok(
  $$
    select * from public.reserve_intelligent_usage(
      '52222222-2222-4222-8222-222222222222', null,
      'eeeeeeee-3333-4333-8333-eeeeeeeeeeee', 'google-gemini', 'test-model', 'no-policy-0003',
      100, 100, 100, 120
    )
  $$,
  'P0001', null::text,
  'missing user policy denies generation by default'
);

select is(
  (select reservation_status from public.reserve_intelligent_usage(
    '51111111-1111-4111-8111-111111111111', null,
    'eeeeeeee-1111-4111-8111-eeeeeeeeeeee', 'google-gemini', 'test-model', 'usage-key-0001',
    100, 100, 100, 120
  )),
  'reserved',
  'a configured user policy allows an atomic reservation'
);

select is(
  (select replayed from public.reserve_intelligent_usage(
    '51111111-1111-4111-8111-111111111111', null,
    'eeeeeeee-1111-4111-8111-eeeeeeeeeeee', 'google-gemini', 'test-model', 'usage-key-0001',
    100, 100, 100, 120
  )),
  true,
  'repeating the same idempotency key returns the existing reservation'
);

select throws_ok(
  $$
    select * from public.reserve_intelligent_usage(
      '51111111-1111-4111-8111-111111111111', null,
      'eeeeeeee-1111-4111-8111-eeeeeeeeeeee', 'google-gemini', 'test-model', 'usage-key-0002',
      100, 100, 100, 120
    )
  $$,
  'P0001', null::text,
  'the in-flight concurrency ceiling rejects an additional request'
);

select throws_ok(
  $$
    select * from public.reserve_intelligent_usage(
      '51111111-1111-4111-8111-111111111111', null,
      'eeeeeeee-1111-4111-8111-eeeeeeeeeeee', 'google-gemini', 'different-model', 'usage-key-0001',
      100, 100, 100, 120
    )
  $$,
  'P0001', null::text,
  'reusing an idempotency key with different request parameters is rejected'
);

-- Simulate an ambiguous provider timeout after the reservation lease.
-- Count unsettled spend for the entire budget window, not as an active call.
reset role;
update public.intelligent_usage_reservations
set expires_at = now() - interval '1 second'
where idempotency_key = 'usage-key-0001';

-- Keep the service-role JWT claim but inspect the private reservation ID as
-- the migration owner; service_role itself has no direct table read grants.
reset role;

select is(
  public.mark_intelligent_usage_uncertain(
    (select id from public.intelligent_usage_reservations where idempotency_key = 'usage-key-0001')
  ),
  true,
  'ambiguous provider outcomes can be held for reconciliation'
);

select is(
  (select reservation_status from public.reserve_intelligent_usage(
    '51111111-1111-4111-8111-111111111111', null,
    'eeeeeeee-1111-4111-8111-eeeeeeeeeeee', 'google-gemini', 'test-model', 'usage-key-0001',
    100, 100, 100, 120
  )),
  'reconciliation_required',
  'same-key retries cannot duplicate a request awaiting reconciliation'
);

select throws_ok(
  $$
    select * from public.reserve_intelligent_usage(
      '51111111-1111-4111-8111-111111111111', null,
      'eeeeeeee-1111-4111-8111-eeeeeeeeeeee', 'google-gemini', 'test-model', 'usage-key-over-budget',
      100, 401, 100, 120
    )
  $$,
  'P0001', null::text,
  'the expired hold still consumes 100 of 500 input tokens'
);

select is(
  (select reservation_status from public.reserve_intelligent_usage(
    '51111111-1111-4111-8111-111111111111', null,
    'eeeeeeee-1111-4111-8111-eeeeeeeeeeee', 'google-gemini', 'test-model', 'usage-key-after-timeout',
    100, 400, 100, 120
  )),
  'reserved',
  'the exact remaining budget is available once the lease expires'
);

select ok(
  public.release_intelligent_usage(
    (select id from public.intelligent_usage_reservations where idempotency_key='usage-key-after-timeout')
  ),
  'release the second test lease before checking late completion'
);

-- The original request may still finish and must be accounted for.
reset role;

select is(
  (select replayed from public.commit_intelligent_usage(
    (select id from public.intelligent_usage_reservations where idempotency_key = 'usage-key-0001'),
    'google-gemini', 'test-model', 80, 60
  )),
  false,
  'provider usage is committed to the durable ledger'
);

select is(
  (select replayed from public.commit_intelligent_usage(
    (select id from public.intelligent_usage_reservations where idempotency_key = 'usage-key-0001'),
    'google-gemini', 'test-model', 80, 60
  )),
  true,
  'repeating an identical usage commit is idempotent'
);

select is(
  (select total_tokens from public.intelligent_usage_events
   where reservation_id = (select id from public.intelligent_usage_reservations where idempotency_key = 'usage-key-0001')),
  140::bigint,
  'the ledger stores provider-reported input plus output tokens'
);

select lives_ok(
  $$
    select * from public.reserve_intelligent_usage(
      '51111111-1111-4111-8111-111111111111', null,
      'eeeeeeee-1111-4111-8111-eeeeeeeeeeee', 'google-gemini', 'test-model', 'usage-key-release',
      100, 100, 100, 120
    )
  $$,
  'a subsequent request can reserve capacity after the prior request commits'
);

select is(
  public.release_intelligent_usage(
    (select id from public.intelligent_usage_reservations where idempotency_key = 'usage-key-release')
  ),
  true,
  'failed provider work can release an active reservation'
);

select is(
  public.release_intelligent_usage(
    (select id from public.intelligent_usage_reservations where idempotency_key = 'usage-key-release')
  ),
  false,
  'releasing an already completed reservation is idempotent'
);

set local role service_role;

select throws_ok(
  $$
    select * from public.reserve_intelligent_usage(
      '51111111-1111-4111-8111-111111111111', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
      'eeeeeeee-2222-4222-8222-eeeeeeeeeeee', 'google-gemini', 'test-model', 'workspace-no-policy',
      100, 100, 100, 120
    )
  $$,
  'P0001', null::text,
  'workspace-scoped usage is denied until a workspace policy is configured'
);

reset role;

insert into public.intelligent_usage_policies (
  subject_type, subject_id, policy_version, approved_by, approved_at, window_seconds, max_requests,
  max_input_tokens, max_output_tokens, max_concurrent_requests,
  max_prompt_characters, max_output_tokens_per_request, enabled
) values (
  'workspace', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'test-workspace-v1', '51111111-1111-4111-8111-111111111111', now(), 3600, 10,
  2000, 2000, 2, 12000, 512, true
);

set local role service_role;
set local "request.jwt.claim.role" = 'service_role';

select lives_ok(
  $$
    select * from public.reserve_intelligent_usage(
      '51111111-1111-4111-8111-111111111111', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
      'eeeeeeee-2222-4222-8222-eeeeeeeeeeee', 'google-gemini', 'test-model', 'workspace-policy-01',
      100, 100, 100, 120
    )
  $$,
  'workspace-scoped reservations require and accept a matching workspace policy'
);

select ok(
  not has_table_privilege('anon', 'public.intelligent_usage_reservations', 'SELECT'),
  'anonymous users cannot inspect reservations'
);

reset role;

delete from public.intelligent_conversations
where id = 'eeeeeeee-1111-4111-8111-eeeeeeeeeeee';

select is(
  (select count(*)::integer from public.intelligent_usage_events),
  1,
  'deleting conversation content does not erase the non-content usage ledger'
);

select * from finish();
rollback;
