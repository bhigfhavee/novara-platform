begin;

create extension if not exists pgtap with schema extensions;

select plan(26);

insert into auth.users (id, email) values
  ('61111111-1111-4111-8111-111111111111', 'assistant-owner@novara-test.invalid'),
  ('62222222-2222-4222-8222-222222222222', 'assistant-other@novara-test.invalid');

insert into public.intelligent_conversations (id, owner_id, title) values
  ('aaaaaaaa-6111-4111-8111-aaaaaaaaaaaa', '61111111-1111-4111-8111-111111111111', 'Assistant persistence thread'),
  ('aaaaaaaa-6222-4222-8222-aaaaaaaaaaaa', '62222222-2222-4222-8222-222222222222', 'Other private thread'),
  ('aaaaaaaa-6333-4333-8333-aaaaaaaaaaaa', '61111111-1111-4111-8111-111111111111', 'User prompt thread');

insert into public.intelligent_usage_policies (
  subject_type, subject_id, policy_version, approved_by, approved_at, window_seconds,
  max_requests, max_input_tokens, max_output_tokens, max_concurrent_requests,
  max_prompt_characters, max_output_tokens_per_request, enabled
) values (
  'user', '61111111-1111-4111-8111-111111111111', 'assistant-test-v1',
  '61111111-1111-4111-8111-111111111111', now(), 3600,
  10, 10000, 10000, 2, 12000, 1024, true
);

create temporary table test_usage_reservations (
  label text primary key,
  reservation_id uuid not null
);

select ok(
  (select relrowsecurity from pg_class where oid = 'public.intelligent_messages'::regclass),
  'assistant message storage remains protected by RLS'
);
select ok(
  not has_column_privilege('authenticated', 'public.intelligent_messages', 'usage_reservation_id', 'INSERT'),
  'authenticated clients cannot attach usage reservations to messages'
);
select ok(
  not has_table_privilege('service_role', 'public.intelligent_messages', 'INSERT'),
  'service role cannot directly insert assistant messages'
);
select ok(
  not has_function_privilege('authenticated', 'public.append_intelligent_assistant_message(uuid,text)', 'EXECUTE'),
  'authenticated clients cannot invoke the assistant persistence function'
);
select ok(
  has_function_privilege('service_role', 'public.append_intelligent_assistant_message(uuid,text)', 'EXECUTE'),
  'service role can invoke the restricted assistant persistence function'
);

set local "request.jwt.claim.role" = 'service_role';

insert into test_usage_reservations (label, reservation_id)
select 'committed',
  (select reservation_id from public.reserve_intelligent_usage(
    '61111111-1111-4111-8111-111111111111', null,
    'aaaaaaaa-6111-4111-8111-aaaaaaaaaaaa', 'google-gemini', 'test-model',
    'assistant-usage-0001', 100, 100, 200, 120
  ));

select lives_ok(
  $$
    select * from public.commit_intelligent_usage(
      (select reservation_id from test_usage_reservations where label = 'committed'),
      'google-gemini', 'test-model', 80, 60
    )
  $$,
  'assistant message persistence starts from a committed usage event'
);

select is(
  (select replayed from public.append_intelligent_assistant_message(
    (select reservation_id from test_usage_reservations where label = 'committed'),
    repeat('x', 13000)
  )),
  false,
  'the trusted server can append an assistant response'
);

select is(
  (select role from public.intelligent_messages
   where usage_reservation_id = (select reservation_id from test_usage_reservations where label = 'committed')),
  'assistant',
  'the persisted response is marked as assistant-authored'
);

select is(
  (select model from public.intelligent_messages
   where usage_reservation_id = (select reservation_id from test_usage_reservations where label = 'committed')),
  'test-model',
  'the assistant message model is taken from its committed reservation'
);

select is(
  (select char_length(content) from public.intelligent_messages
   where usage_reservation_id = (select reservation_id from test_usage_reservations where label = 'committed')),
  13000,
  'assistant output larger than the user prompt limit can be persisted'
);

select is(
  (select count(*)::integer from public.intelligent_messages
   where usage_reservation_id = (select reservation_id from test_usage_reservations where label = 'committed')),
  1,
  'a reservation can be linked to only one assistant message'
);

select is(
  (select replayed from public.append_intelligent_assistant_message(
    (select reservation_id from test_usage_reservations where label = 'committed'),
    repeat('x', 13000)
  )),
  true,
  'repeating the same append is idempotent'
);

select throws_ok(
  $$
    select * from public.append_intelligent_assistant_message(
      (select reservation_id from test_usage_reservations where label = 'committed'),
      'Different response content'
    )
  $$,
  'P0001', null::text,
  'a retry cannot replace an already persisted assistant response'
);

insert into test_usage_reservations (label, reservation_id)
select 'atomic',
  (select reservation_id from public.reserve_intelligent_usage(
    '61111111-1111-4111-8111-111111111111', null,
    'aaaaaaaa-6111-4111-8111-aaaaaaaaaaaa', 'google-gemini', 'test-model',
    'assistant-usage-atomic', 100, 100, 200, 120
  ));

select throws_ok(
  $$
    select * from public.finalize_intelligent_response(
      (select reservation_id from test_usage_reservations where label = 'atomic'),
      'google-gemini', 'test-model', 80, 60, repeat('x', 65000)
    )
  $$,
  '22023', null::text,
  'a response that cannot be persisted rejects the entire finalization transaction'
);

select is(
  (select status from public.intelligent_usage_reservations
   where id = (select reservation_id from test_usage_reservations where label = 'atomic')),
  'reserved',
  'failed atomic finalization rolls back the usage reservation status'
);

select is(
  (select count(*)::integer from public.intelligent_usage_events
   where reservation_id = (select reservation_id from test_usage_reservations where label = 'atomic')),
  0,
  'failed atomic finalization leaves no partial usage event'
);

select is(
  (select replayed from public.finalize_intelligent_response(
    (select reservation_id from test_usage_reservations where label = 'atomic'),
    'google-gemini', 'test-model', 80, 60, 'Atomic assistant response.'
  )),
  false,
  'successful finalization commits usage and assistant content together'
);

select is(
  (select count(*)::integer from public.intelligent_messages
   where usage_reservation_id = (select reservation_id from test_usage_reservations where label = 'atomic')),
  1,
  'atomic finalization creates exactly one assistant message'
);

select is(
  (select replayed from public.finalize_intelligent_response(
    (select reservation_id from test_usage_reservations where label = 'atomic'),
    'google-gemini', 'test-model', 80, 60, 'Atomic assistant response.'
  )),
  true,
  'repeating finalization returns the existing usage event and assistant message'
);

insert into test_usage_reservations (label, reservation_id)
select 'uncommitted',
  (select reservation_id from public.reserve_intelligent_usage(
    '61111111-1111-4111-8111-111111111111', null,
    'aaaaaaaa-6111-4111-8111-aaaaaaaaaaaa', 'google-gemini', 'test-model',
    'assistant-usage-0002', 100, 100, 200, 120
  ));

select throws_ok(
  $$
    select * from public.append_intelligent_assistant_message(
      (select reservation_id from test_usage_reservations where label = 'uncommitted'),
      'This must not be stored before usage is committed.'
    )
  $$,
  'P0001', null::text,
  'assistant responses cannot be persisted before usage is committed'
);

set local role authenticated;
set local "request.jwt.claim.sub" = '61111111-1111-4111-8111-111111111111';

select lives_ok(
  $$
    insert into public.intelligent_messages (conversation_id, owner_id, role, content)
    values (
      'aaaaaaaa-6333-4333-8333-aaaaaaaaaaaa',
      '61111111-1111-4111-8111-111111111111',
      'user',
      'A normal user prompt'
    )
  $$,
  'authenticated owners can still insert ordinary user prompts'
);

select throws_ok(
  $$
    insert into public.intelligent_messages (conversation_id, owner_id, role, content)
    values (
      'aaaaaaaa-6333-4333-8333-aaaaaaaaaaaa',
      '61111111-1111-4111-8111-111111111111',
      'user',
      repeat('x', 12001)
    )
  $$,
  '42501', null::text,
  'authenticated user prompts remain capped at 12,000 characters'
);

select throws_ok(
  $$
    insert into public.intelligent_messages (conversation_id, owner_id, role, content)
    values (
      'aaaaaaaa-6333-4333-8333-aaaaaaaaaaaa',
      '61111111-1111-4111-8111-111111111111',
      'assistant',
      'A forged assistant response'
    )
  $$,
  '42501', null::text,
  'authenticated owners cannot forge assistant messages'
);

reset role;

select throws_ok(
  $guard$delete from public.intelligent_conversations where id = 'aaaaaaaa-6111-4111-8111-aaaaaaaaaaaa'$guard$,
  'P0001', 'conversation_generation_active',
  'a conversation with an uncommitted reservation cannot be deleted'
);
-- This fixture never called the provider. Release its reservation before
-- exercising the existing completed-conversation deletion assertions.
update public.intelligent_usage_reservations set status = 'released'
where id = (select reservation_id from test_usage_reservations where label = 'uncommitted');

delete from public.intelligent_conversations
where id = 'aaaaaaaa-6111-4111-8111-aaaaaaaaaaaa';

select throws_ok(
  $$
    select * from public.append_intelligent_assistant_message(
      (select reservation_id from test_usage_reservations where label = 'committed'),
      'A response for a deleted conversation'
    )
  $$,
  'P0001', null::text,
  'assistant responses are not attached to deleted conversations'
);

select is(
  (select count(*)::integer from public.intelligent_usage_events),
  2,
  'deleting a conversation does not erase usage accounting events'
);

select * from finish();
rollback;
