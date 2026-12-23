-- Count attempted searches, including provider errors, before outbound calls.
create table public.intelligent_search_attempts (
 reservation_id uuid primary key references public.intelligent_usage_reservations(id) on delete cascade,
 owner_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now()
);
alter table public.intelligent_search_attempts enable row level security;
revoke all on public.intelligent_search_attempts from public, anon, authenticated, service_role;
create function public.reserve_intelligent_search(p_reservation_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_owner uuid;
begin
 if (select auth.role()) is distinct from 'service_role' then raise exception 'service_role_required' using errcode='42501'; end if;
 perform pg_catalog.pg_advisory_xact_lock(932761);
 select owner_id into v_owner from public.intelligent_usage_reservations where id=p_reservation_id and status='reserved' and expires_at>now();
 if not found then return false; end if;
 if (select count(*) from public.intelligent_search_attempts where created_at > now()-interval '30 days') >= 300 then return false; end if;
 if (select count(*) from public.intelligent_search_attempts where owner_id=v_owner and created_at > now()-interval '1 day') >= 5 then return false; end if;
 insert into public.intelligent_search_attempts(reservation_id,owner_id) values(p_reservation_id,v_owner) on conflict do nothing;
 return found;
end $$;
revoke all on function public.reserve_intelligent_search(uuid) from public, anon, authenticated;
grant execute on function public.reserve_intelligent_search(uuid) to service_role;
