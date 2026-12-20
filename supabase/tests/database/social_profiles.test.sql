begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

insert into auth.users (id, email) values
  ('a1111111-1111-4111-8111-111111111111','social-a@novara-test.invalid'),
  ('b2222222-2222-4222-8222-222222222222','social-b@novara-test.invalid');

select ok((select relrowsecurity from pg_class where oid='public.social_profiles'::regclass),'RLS enabled');
select ok(not has_table_privilege('anon','public.social_profiles','SELECT'),'anonymous read denied');
select ok(not has_column_privilege('authenticated','public.social_profiles','user_id','INSERT'),'cannot choose another owner');
select ok(not has_column_privilege('authenticated','public.social_profiles','user_id','UPDATE'),'cannot reassign owner');
select ok(not has_column_privilege('authenticated','public.social_profiles','username','UPDATE'),'username immutable');
select ok(not has_column_privilege('authenticated','public.social_profiles','created_at','INSERT'),'cannot forge timestamp');

set local role authenticated;
set local "request.jwt.claim.sub" = 'a1111111-1111-4111-8111-111111111111';
select throws_ok($$ insert into public.social_profiles(username,display_name) values ('novara_support','Fake Support') $$,'23514',null::text,'official namespace reserved');
select throws_ok($$ insert into public.social_profiles(username,display_name) values ('UPPER','Upper Case') $$,'23514',null::text,'uppercase rejected at database');
select throws_ok($$ insert into public.social_profiles(username,display_name) values ('ab','Short') $$,'23514',null::text,'short usernames rejected');
select lives_ok($$ insert into public.social_profiles(username,display_name) values ('member_a','Member A') $$,'owner can opt in');
select is((select count(*)::int from public.social_profiles),1,'owner reads own profile');
select lives_ok($$ update public.social_profiles set bio='My projects' where username='member_a' $$,'owner can update bio');
select is((select bio from public.social_profiles where username='member_a'),'My projects','bio persists');
select throws_ok($$ update public.social_profiles set username='new_name' where username='member_a' $$,'42501',null::text,'rename denied');

set local "request.jwt.claim.sub" = 'b2222222-2222-4222-8222-222222222222';
select is((select count(*)::int from public.social_profiles),0,'private profile hidden from another member');
select throws_ok($$ insert into public.social_profiles(username,display_name) values ('member_a','Impostor') $$,'23505',null::text,'username globally unique');
select lives_ok($$ insert into public.social_profiles(username,display_name) values ('member_b','Member B') $$,'second member can opt in');
select is((with changed as (update public.social_profiles set bio='Tampered' where username='member_a' returning 1) select count(*)::int from changed),0,'cross-user update denied');
select is((with removed as (delete from public.social_profiles where username='member_a' returning 1) select count(*)::int from removed),0,'cross-user delete denied');
select is((with removed as (delete from public.social_profiles where username='member_b' returning 1) select count(*)::int from removed),1,'owner can opt out');
reset role;
select * from finish();
rollback;
