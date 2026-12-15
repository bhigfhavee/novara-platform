begin;

create extension if not exists pgtap with schema extensions;

select plan(16);

insert into auth.users (id, email) values
  ('71111111-1111-4111-8111-111111111111', 'fingerprint-owner@novara-test.invalid');

insert into public.intelligent_conversations (id, owner_id, title) values
  ('bbbbbbbb-7111-4111-8111-bbbbbbbbbbbb', '71111111-1111-4111-8111-111111111111', 'Fingerprint test');

insert into public.intelligent_usage_policies (
  subject_type, subject_id, policy_version, approved_by, approved_at, window_seconds,
  max_requests, max_input_tokens, max_output_tokens, max_concurrent_requests,
  max_prompt_characters, max_output_tokens_per_request, enabled
) values (
  'user', '71111111-1111-4111-8111-111111111111', 'fingerprint-test-v1',
  '71111111-1111-4111-8111-111111111111', now(), 3600,
  10, 100000, 100000, 3, 12000, 1024, true
);

insert into public.intelligent_provider_budgets (
  provider_id, model, budget_version, approved_by, approved_at, window_seconds,
  max_requests, max_input_tokens, max_output_tokens, max_concurrent_requests, enabled
) values (
  'google-gemini', 'test-model', 'fingerprint-global-v1',
  '71111111-1111-4111-8111-111111111111', now(), 3600,
  1, 1000, 1000, 2, true
);

select ok(
  (select relrowsecurity from pg_class
   where oid = 'public.intelligent_usage_request_fingerprints'::regclass),
  'request fingerprints are protected by RLS'
);
select ok(
  (select relrowsecurity from pg_class
   where oid = 'public.intelligent_provider_budgets'::regclass),
  'provider-wide budgets are protected by RLS'
);
select ok(
  not has_table_privilege('service_role', 'public.intelligent_provider_budgets', 'SELECT'),
  'service role cannot read provider budget configuration directly'
);
select ok(
  not has_table_privilege('service_role', 'public.intelligent_usage_request_fingerprints', 'SELECT'),
  'service role cannot read fingerprint storage directly'
);
select ok(
  not has_function_privilege('anon', 'public.reserve_intelligent_usage_v2(uuid,uuid,uuid,text,text,text,integer,bigint,integer,text,integer)', 'EXECUTE'),
  'anonymous clients cannot reserve fingerprinted usage'
);
select ok(
  not has_function_privilege('authenticated', 'public.reserve_intelligent_usage_v2(uuid,uuid,uuid,text,text,text,integer,bigint,integer,text,integer)', 'EXECUTE'),
  'authenticated clients cannot reserve fingerprinted usage'
);
select ok(
  has_function_privilege('service_role', 'public.reserve_intelligent_usage_v2(uuid,uuid,uuid,text,text,text,integer,bigint,integer,text,integer)', 'EXECUTE'),
  'trusted server can reserve fingerprinted usage'
);

set local "request.jwt.claim.role" = 'service_role';

select is(
  (select replayed from public.reserve_intelligent_usage_v2(
    '71111111-1111-4111-8111-111111111111', null,
    'bbbbbbbb-7111-4111-8111-bbbbbbbbbbbb', 'google-gemini', 'test-model',
    'fingerprint-key-0001', 5, 100, 128, repeat('a', 64), 120
  )),
  false,
  'a new idempotency key creates a reservation'
);

select is(
  (select count(*)::integer from public.intelligent_usage_request_fingerprints f
   join public.intelligent_usage_reservations r on r.id = f.reservation_id
   where r.idempotency_key = 'fingerprint-key-0001'
     and f.request_fingerprint = repeat('a', 64)),
  1,
  'the request fingerprint is stored with its reservation'
);

select is(
  (select replayed from public.reserve_intelligent_usage_v2(
    '71111111-1111-4111-8111-111111111111', null,
    'bbbbbbbb-7111-4111-8111-bbbbbbbbbbbb', 'google-gemini', 'test-model',
    'fingerprint-key-0001', 5, 100, 128, repeat('a', 64), 120
  )),
  true,
  'retrying the same request fingerprint is idempotent'
);

select throws_ok(
  $$$select * from public.reserve_intelligent_usage_v2(
    '71111111-1111-4111-8111-111111111111', null,
    'bbbbbbbb-7111-4111-8111-bbbbbbbbbbbb', 'google-gemini', 'test-model',
    'fingerprint-key-0001', 5, 100, 128, repeat('b', 64), 120
  )$$,
  'P0001', null::text,
  'reusing an idempotency key with a different request body is rejected'
);

select throws_ok(
  $$$select * from public.reserve_intelligent_usage_v2(
    '71111111-1111-4111-8111-111111111111', null,
    'bbbbbbbb-7111-4111-8111-bbbbbbbbbbbb', 'google-gemini', 'test-model',
    'fingerprint-key-invalid', 5, 100, 128, 'not-a-sha256-fingerprint', 120
  )$$,
  '22023', null::text,
  'malformed request fingerprints are rejected'
);

select * from public.reserve_intelligent_usage(
  '71111111-1111-4111-8111-111111111111', null,
  'bbbbbbbb-7111-4111-8111-bbbbbbbbbbbb', 'google-gemini', 'test-model',
  'legacy-key-0001', 5, 100, 128, 120
);

select throws_ok(
  $$select * from public.reserve_intelligent_usage_v2(
    '71111111-1111-4111-8111-111111111111', null,
    'bbbbbbbb-7111-4111-8111-bbbbbbbbbbbb', 'google-gemini', 'test-model',
    'budget-exceeded-key', 5, 100, 128, repeat('d', 64), 120
  )$$,
  'P0001', null::text,
  'provider-wide request ceilings reject additional reservations'
);

select is(
  (select count(*)::integer from public.intelligent_usage_reservations
   where idempotency_key = 'budget-exceeded-key'),
  0,
  'a provider budget denial rolls back the new reservation'
);

select throws_ok(
  $$select * from public.reserve_intelligent_usage_v2(
    '71111111-1111-4111-8111-111111111111', null,
    'bbbbbbbb-7111-4111-8111-bbbbbbbbbbbb', 'google-gemini', 'model-without-budget',
    'missing-global-budget', 5, 100, 128, repeat('e', 64), 120
  )$$,
  'P0001', null::text,
  'generation fails closed when no provider-wide budget is approved'
);

select throws_ok(
  $$select * from public.reserve_intelligent_usage_v2(
    '71111111-1111-4111-8111-111111111111', null,
    'bbbbbbbb-7111-4111-8111-bbbbbbbbbbbb', 'google-gemini', 'test-model',
    'legacy-key-0001', 5, 100, 128, repeat('c', 64), 120
  )$$,
  'P0001', null::text,
  'legacy reservations without a fingerprint cannot be reused'
);

select * from finish();
rollback;
