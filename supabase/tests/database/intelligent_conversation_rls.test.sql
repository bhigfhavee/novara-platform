begin;

create extension if not exists pgtap with schema extensions;

select plan(18);

insert into auth.users (id, email) values
  ('41111111-1111-4111-8111-111111111111', 'intelligent-owner@novara-test.invalid'),
  ('42222222-2222-4222-8222-222222222222', 'intelligent-other@novara-test.invalid');

insert into public.intelligent_conversations (id, owner_id, title) values
  ('aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa', '41111111-1111-4111-8111-111111111111', 'Owner conversation'),
  ('bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb', '42222222-2222-4222-8222-222222222222', 'Other conversation');

insert into public.intelligent_messages (id, conversation_id, owner_id, role, content) values
  ('cccccccc-1111-4111-8111-cccccccccccc', 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa', '41111111-1111-4111-8111-111111111111', 'user', 'Private prompt');

select ok(
  (select relrowsecurity from pg_class where oid = 'public.intelligent_conversations'::regclass),
  'RLS is enabled on Intelligent conversations'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.intelligent_messages'::regclass),
  'RLS is enabled on Intelligent messages'
);
select ok(
  not has_table_privilege('anon', 'public.intelligent_conversations', 'SELECT'),
  'anon cannot read Intelligent conversations'
);
select ok(
  not has_column_privilege('authenticated', 'public.intelligent_conversations', 'owner_id', 'UPDATE'),
  'authenticated users cannot reassign conversation ownership'
);
select ok(
  not has_table_privilege('authenticated', 'public.intelligent_messages', 'UPDATE'),
  'messages are immutable through the authenticated table API'
);
select ok(
  not has_column_privilege('authenticated', 'public.intelligent_messages', 'model', 'INSERT'),
  'authenticated clients cannot write provider attribution columns'
);

set local role authenticated;
set local "request.jwt.claim.sub" = '41111111-1111-4111-8111-111111111111';

select is(
  (select count(*)::integer from public.intelligent_conversations),
  1,
  'a user can only list their own conversations'
);
select is(
  (select count(*)::integer from public.intelligent_messages),
  1,
  'a user can read messages in their own conversations'
);
select lives_ok(
  $$
    insert into public.intelligent_messages (conversation_id, owner_id, role, content)
    values ('aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa', '41111111-1111-4111-8111-111111111111', 'user', 'Another private prompt')
  $$,
  'an owner can add a user message to their own conversation'
);
select throws_ok(
  $$
    insert into public.intelligent_messages (conversation_id, owner_id, role, content)
    values ('aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa', '41111111-1111-4111-8111-111111111111', 'assistant', 'Forged assistant response')
  $$,
  '42501',
  null::text,
  'authenticated users cannot forge assistant messages'
);
select throws_ok(
  $$
    insert into public.intelligent_messages (conversation_id, owner_id, role, content, model, input_tokens, output_tokens)
    values ('aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa', '41111111-1111-4111-8111-111111111111', 'user', 'Forged usage', 'gemini-model', 100, 50)
  $$,
  '42501',
  null::text,
  'authenticated users cannot submit provider model or token metadata'
);
select throws_ok(
  $$
    insert into public.intelligent_messages (conversation_id, owner_id, role, content)
    values ('bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb', '41111111-1111-4111-8111-111111111111', 'user', 'Cross-user prompt')
  $$,
  '42501',
  null::text,
  'a user cannot add messages to another user conversation'
);
select throws_ok(
  $$
    insert into public.intelligent_conversations (owner_id, title)
    values ('42222222-2222-4222-8222-222222222222', 'Spoofed owner')
  $$,
  '42501',
  null::text,
  'a user cannot create a conversation for another account'
);
select lives_ok(
  $$
    update public.intelligent_conversations
    set title = 'Renamed private conversation'
    where id = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa'
  $$,
  'an owner can rename their own conversation'
);
select is(
  (select title from public.intelligent_conversations where id = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa'),
  'Renamed private conversation',
  'conversation title updates persist for the owner'
);

set local "request.jwt.claim.sub" = '42222222-2222-4222-8222-222222222222';

select is(
  (select count(*)::integer from public.intelligent_conversations),
  1,
  'a second user cannot discover the first user conversation'
);
select is(
  (select count(*)::integer from public.intelligent_messages),
  0,
  'a second user cannot discover the first user messages'
);
select is(
  (select count(*)::integer from public.intelligent_messages where id = 'cccccccc-1111-4111-8111-cccccccccccc'),
  0,
  'message lookup remains isolated across accounts'
);

select * from finish();
rollback;
