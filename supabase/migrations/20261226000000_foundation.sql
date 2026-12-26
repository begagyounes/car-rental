-- Phase 1: accounts, roles, agencies and memberships.
-- Access is denied by default: every table has row-level security and explicit grants.

create type public.user_role as enum ('customer', 'agency', 'admin');
create type public.agency_status as enum ('pending', 'approved', 'rejected', 'suspended');
create type public.member_role as enum ('owner', 'staff');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'customer',
  full_name text not null default '' check (char_length(full_name) <= 100),
  created_at timestamptz not null default now()
);

create table public.agencies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 200),
  status public.agency_status not null default 'pending',
  created_at timestamptz not null default now()
);

create table public.agency_members (
  agency_id uuid not null references public.agencies (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.member_role not null default 'staff',
  created_at timestamptz not null default now(),
  primary key (agency_id, user_id)
);

create index agency_members_user_id_idx on public.agency_members (user_id);

-- Helpers live in a schema that the API does not expose. They are security
-- definer so that policies can read these tables without recursing.
create schema private;
grant usage on schema private to authenticated;

create function private.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

create function private.is_agency_member(target uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.agency_members
    where agency_id = target and user_id = (select auth.uid())
  );
$$;

-- A profile is created for every new account. The metadata is user input, so
-- it can only ever select 'customer' or 'agency', never 'admin'.
create function private.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, role, full_name)
  values (
    new.id,
    case when new.raw_user_meta_data ->> 'role' = 'agency'
      then 'agency'::public.user_role
      else 'customer'::public.user_role
    end,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 100)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Second line of defence for agency approval: even if a later policy lets
-- members edit their agency, only an admin (or the server) can change status.
create function private.guard_agency_status()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.status is distinct from old.status
     and current_user in ('anon', 'authenticated')
     and not private.is_admin() then
    raise exception 'only an admin can change agency status'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger guard_agency_status
  before update on public.agencies
  for each row execute function private.guard_agency_status();

alter table public.profiles enable row level security;
alter table public.agencies enable row level security;
alter table public.agency_members enable row level security;

revoke all on public.profiles, public.agencies, public.agency_members
  from anon, authenticated;

grant all on public.profiles, public.agencies, public.agency_members
  to service_role;

-- Users may rename themselves. The role column is not writable.
grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;
grant select, insert, update, delete on public.agencies to authenticated;
grant select, insert, update, delete on public.agency_members to authenticated;

create policy "read own profile or as admin" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()));

create policy "update own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "members and admins read agencies" on public.agencies
  for select to authenticated
  using (private.is_agency_member(id) or (select private.is_admin()));

create policy "admins create agencies" on public.agencies
  for insert to authenticated
  with check ((select private.is_admin()));

create policy "admins update agencies" on public.agencies
  for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "admins delete agencies" on public.agencies
  for delete to authenticated
  using ((select private.is_admin()));

create policy "members and admins read memberships" on public.agency_members
  for select to authenticated
  using (private.is_agency_member(agency_id) or (select private.is_admin()));

create policy "admins add members" on public.agency_members
  for insert to authenticated
  with check ((select private.is_admin()));

create policy "admins update members" on public.agency_members
  for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "admins remove members" on public.agency_members
  for delete to authenticated
  using ((select private.is_admin()));
