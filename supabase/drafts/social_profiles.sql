-- Reviewed candidate. Generate migration filename with Supabase CLI after isolated validation.
-- No existing user is automatically enrolled in social features.
create table public.social_profiles (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  username text not null unique,
  display_name text not null,
  bio text not null default '',
  created_at timestamptz not null default now(),
  constraint social_username_format check (username ~ '^[a-z][a-z0-9_]{2,23}$'),
  constraint social_username_reserved check (
    username not like 'novara%'
    and username not in ('welcome','creators','developers','support','admin','administrator','official','moderator','system','staff','security','help','billing')
  ),
  constraint social_display_name_format check (
    display_name = btrim(display_name) and char_length(display_name) between 2 and 48
    and display_name !~ '[[:cntrl:]]'
  ),
  constraint social_bio_format check (char_length(bio) <= 280)
);

alter table public.social_profiles enable row level security;
revoke all privileges on table public.social_profiles from public, anon, authenticated, service_role;
grant select on table public.social_profiles to authenticated;
grant insert (username, display_name, bio) on table public.social_profiles to authenticated;
grant update (display_name, bio) on table public.social_profiles to authenticated;
grant delete on table public.social_profiles to authenticated;
grant select, insert, update, delete on table public.social_profiles to service_role;

create policy social_profiles_read_own on public.social_profiles for select to authenticated
using (user_id = (select auth.uid()));
create policy social_profiles_create_own on public.social_profiles for insert to authenticated
with check (user_id = (select auth.uid()));
create policy social_profiles_update_own on public.social_profiles for update to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy social_profiles_delete_own on public.social_profiles for delete to authenticated
using (user_id = (select auth.uid()));

-- Deliberately no public/discoverable profile policies, graph or official status
-- until moderation, blocking, rate limits and visibility requirements are verified.
