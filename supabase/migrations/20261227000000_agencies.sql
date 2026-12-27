-- Phase 2: agency registration and verification, documents, branches, staff,
-- cars and availability.
--
-- "Today" for document expiry is the date in UTC. A document is valid through
-- its expiry date. Errors raised for the app use a short code as the message.

create extension if not exists btree_gist with schema extensions;
create extension if not exists pgcrypto with schema extensions;

create type public.document_subject as enum ('agency', 'car');
create type public.document_status as enum ('pending', 'approved', 'rejected', 'superseded');
create type public.car_status as enum ('pending', 'approved', 'rejected', 'suspended');
create type public.car_category as enum ('economy', 'compact', 'sedan', 'suv', 'van', 'luxury');
create type public.transmission as enum ('manual', 'automatic');
create type public.fuel_type as enum ('petrol', 'diesel', 'hybrid', 'electric');
create type public.card_type as enum
  ('visa_credit', 'visa_debit', 'mastercard_credit', 'mastercard_debit', 'amex');

-- ---------------------------------------------------------------- agencies

alter table public.agencies
  add column registration_number text check (char_length(registration_number) <= 100),
  add column country_code text check (country_code ~ '^[A-Z]{2}$'),
  add column contact_phone text check (char_length(contact_phone) <= 50),
  add column status_reason text check (char_length(status_reason) <= 500),
  add column submitted_at timestamptz,
  add column rejected_at timestamptz;

-- One agency per account.
create unique index agency_members_one_agency_per_user on public.agency_members (user_id);

-- --------------------------------------------- configurable document rules

create table public.document_types (
  key text primary key check (key ~ '^[a-z_]{1,60}$'),
  subject public.document_subject not null,
  has_expiry boolean not null,
  warn_days integer not null default 30 check (warn_days between 1 and 365),
  unique (key, subject)
);

-- country_code '*' is the default list, used for a country and subject that
-- has no rows of its own.
create table public.document_requirements (
  country_code text not null check (country_code = '*' or country_code ~ '^[A-Z]{2}$'),
  type_key text not null references public.document_types (key) on delete cascade,
  primary key (country_code, type_key)
);

insert into public.document_types (key, subject, has_expiry) values
  ('business_registration', 'agency', false),
  ('agency_insurance', 'agency', true),
  ('car_registration', 'car', true),
  ('car_insurance', 'car', true);

insert into public.document_requirements (country_code, type_key)
select '*', key from public.document_types;

-- ---------------------------------------------------------------- branches

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 200),
  address text not null check (char_length(btrim(address)) between 1 and 300),
  city text not null check (char_length(btrim(city)) between 1 and 100),
  country_code text not null check (country_code ~ '^[A-Z]{2}$'),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  timezone text not null,
  phone text not null check (char_length(btrim(phone)) between 1 and 50),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  created_at timestamptz not null default now(),
  unique (id, agency_id)
);
create index branches_agency_id_idx on public.branches (agency_id);

-- -------------------------------------------------------------------- cars

create table public.cars (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  branch_id uuid not null,
  make text not null check (char_length(btrim(make)) between 1 and 60),
  model text not null check (char_length(btrim(model)) between 1 and 60),
  year integer not null check (year between 1980 and 2100),
  category public.car_category not null,
  transmission public.transmission not null,
  fuel public.fuel_type not null,
  seats integer not null check (seats between 1 and 20),
  plate text not null check (char_length(btrim(plate)) between 1 and 20),
  -- Money is in the currency's smallest unit, always with its currency code.
  daily_price_minor bigint not null check (daily_price_minor > 0),
  deposit_minor bigint not null check (deposit_minor >= 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  card_types public.card_type[] not null check (cardinality(card_types) > 0),
  status public.car_status not null default 'pending',
  status_reason text check (char_length(status_reason) <= 500),
  created_at timestamptz not null default now(),
  unique (id, agency_id),
  -- A car can only be in a branch of its own agency.
  foreign key (branch_id, agency_id) references public.branches (id, agency_id)
);
create unique index cars_plate_per_agency on public.cars (agency_id, upper(btrim(plate)));
create index cars_branch_id_idx on public.cars (branch_id);

create table public.car_photos (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null,
  car_id uuid not null,
  storage_path text not null unique,
  created_at timestamptz not null default now(),
  foreign key (car_id, agency_id) references public.cars (id, agency_id) on delete cascade,
  check (starts_with(storage_path, agency_id::text || '/'))
);
create index car_photos_car_id_idx on public.car_photos (car_id);

create table public.car_blocks (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null,
  car_id uuid not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text not null default '' check (char_length(reason) <= 200),
  created_at timestamptz not null default now(),
  foreign key (car_id, agency_id) references public.cars (id, agency_id) on delete cascade,
  check (ends_at > starts_at),
  -- No two blocks of one car may overlap. Bookings will rely on this.
  constraint car_blocks_no_overlap
    exclude using gist (car_id with =, tstzrange(starts_at, ends_at) with &&)
);

-- --------------------------------------------------------------- documents

-- Each upload is a new row, so an approved file is never changed in place.
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  car_id uuid,
  type_key text not null references public.document_types (key),
  storage_path text not null unique,
  file_name text not null check (char_length(file_name) between 1 and 200),
  expires_on date,
  status public.document_status not null default 'pending',
  rejection_reason text check (char_length(rejection_reason) <= 500),
  uploaded_by uuid references public.profiles (id) on delete set null,
  uploaded_at timestamptz not null default now(),
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  foreign key (car_id, agency_id) references public.cars (id, agency_id) on delete cascade
);
-- At most one approved and one waiting version of each document.
create unique index documents_one_per_state on public.documents
  (agency_id, car_id, type_key, status) nulls not distinct
  where status in ('pending', 'approved');
create index documents_car_id_idx on public.documents (car_id);

create table public.document_access_log (
  id bigint generated always as identity primary key,
  -- No foreign key: the log outlives the document.
  document_id uuid not null,
  storage_path text not null,
  admin_id uuid not null,
  viewed_at timestamptz not null default now()
);
create index document_access_log_recent on public.document_access_log (storage_path, admin_id);

create table public.agency_invitations (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  email text not null check (email = lower(email) and char_length(email) <= 254),
  -- Only a hash is stored, so reading this table does not give a usable link.
  token_hash text not null unique,
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index agency_invitations_agency_id_idx on public.agency_invitations (agency_id);

-- ----------------------------------------------------------------- helpers

-- Members of an agency that is not suspended may change its cars and calendar.
create function private.can_work(target uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.agency_members m
    join public.agencies a on a.id = m.agency_id
    where m.agency_id = target and m.user_id = (select auth.uid())
      and a.status <> 'suspended'
  );
$$;

-- Owners also manage business details, documents, branches and staff.
create function private.can_manage(target uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.agency_members m
    join public.agencies a on a.id = m.agency_id
    where m.agency_id = target and m.user_id = (select auth.uid())
      and m.role = 'owner' and a.status <> 'suspended'
  );
$$;

-- Storage paths start with the agency id. Compared as text so that a
-- malformed path is simply refused.
create function private.folder_access(object_name text, need text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.agency_members m
    where m.user_id = (select auth.uid())
      and m.agency_id::text = split_part(object_name, '/', 1)
      and case need
            when 'read' then true
            when 'work' then private.can_work(m.agency_id)
            when 'manage' then private.can_manage(m.agency_id)
            else false
          end
  );
$$;

create function private.today()
returns date
language sql stable set search_path = ''
as $$ select (now() at time zone 'utc')::date $$;

create function private.required_types(country text, wanted public.document_subject)
returns setof public.document_types
language sql stable security definer set search_path = ''
as $$
  select t.* from public.document_types t
  join public.document_requirements r on r.type_key = t.key
  where t.subject = wanted
    and r.country_code = case when exists (
          select 1 from public.document_requirements r2
          join public.document_types t2 on t2.key = r2.type_key
          where r2.country_code = country and t2.subject = wanted
        ) then country else '*' end;
$$;

-- Every required document with its current approved and waiting versions.
-- Agency documents follow the agency's country, car documents the branch's.
create function private.requirement_state(target uuid)
returns table (
  car_id uuid,
  type_key text,
  has_expiry boolean,
  warn_days integer,
  approved_until date,
  is_approved boolean,
  is_pending boolean
)
language sql stable security definer set search_path = ''
as $$
  with needed as (
    select null::uuid as car_id, t.key, t.has_expiry, t.warn_days
    from public.agencies a
    cross join lateral private.required_types(a.country_code, 'agency') t
    where a.id = target
    union all
    select c.id, t.key, t.has_expiry, t.warn_days
    from public.cars c
    join public.branches b on b.id = c.branch_id
    cross join lateral private.required_types(b.country_code, 'car') t
    where c.agency_id = target
  )
  select n.car_id, n.key, n.has_expiry, n.warn_days,
         a.expires_on, a.id is not null, p.id is not null
  from needed n
  left join public.documents a
    on a.agency_id = target and a.car_id is not distinct from n.car_id
   and a.type_key = n.key and a.status = 'approved'
  left join public.documents p
    on p.agency_id = target and p.car_id is not distinct from n.car_id
   and p.type_key = n.key and p.status = 'pending';
$$;

-- True when nothing required is missing or expired by the given date. With no
-- car it checks the agency's documents, otherwise that car's.
create function private.documents_valid(target uuid, target_car uuid, until_date date)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select not exists (
    select 1 from private.requirement_state(target) s
    where s.car_id is not distinct from target_car
      and (not s.is_approved
           or (s.has_expiry and (s.approved_until is null or s.approved_until < until_date)))
  );
$$;

-- ------------------------------------------------------------- availability

-- Whether a car could be offered for a period: agency and car approved, all
-- documents valid until the period ends, and nothing blocked. Listing in
-- phase 3 and booking in phase 5 must use this.
create function public.car_is_available(target_car uuid, from_at timestamptz, to_at timestamptz)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select a.status = 'approved' and c.status = 'approved'
      and private.documents_valid(c.agency_id, null, last_day)
      and private.documents_valid(c.agency_id, c.id, last_day)
      and not exists (
        select 1 from public.car_blocks k
        where k.car_id = c.id
          and tstzrange(k.starts_at, k.ends_at) && tstzrange(from_at, to_at)
      )
    from public.cars c
    join public.agencies a on a.id = c.agency_id
    cross join lateral (
      select greatest(private.today(), (to_at at time zone 'utc')::date) as last_day
    ) d
    where c.id = target_car and to_at > from_at
      and (private.is_agency_member(c.agency_id) or private.is_admin())
  ), false);
$$;

-- What an agency has to upload: its own documents (no car) and each car's.
create function public.required_documents(target uuid)
returns table (car_id uuid, type_key text, has_expiry boolean)
language sql stable security definer set search_path = ''
as $$
  select s.car_id, s.type_key, s.has_expiry
  from private.requirement_state(target) s
  where private.is_agency_member(target) or private.is_admin()
  order by s.car_id, s.type_key;
$$;

-- Documents that are missing, expired or expiring soon, for the warning list.
create function public.document_alerts(target uuid)
returns table (car_id uuid, type_key text, expires_on date, state text, renewal_pending boolean)
language sql stable security definer set search_path = ''
as $$
  select s.car_id, s.type_key, s.approved_until,
         case
           when not s.is_approved then 'missing'
           when s.approved_until < private.today() then 'expired'
           else 'expiring'
         end,
         s.is_pending
  from private.requirement_state(target) s
  where (private.is_agency_member(target) or private.is_admin())
    and (not s.is_approved
         or (s.has_expiry and s.approved_until <= private.today() + s.warn_days));
$$;

-- Blocks whole days in the branch's time zone; the last day is included.
create function public.block_car(target_car uuid, first_day date, last_day date, note text default '')
returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  car record;
begin
  select c.agency_id, b.timezone into car
  from public.cars c join public.branches b on b.id = c.branch_id
  where c.id = target_car;
  if not found then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if last_day < first_day or last_day - first_day > 730 then
    raise exception 'bad_dates';
  end if;
  insert into public.car_blocks (agency_id, car_id, starts_at, ends_at, reason)
  values (car.agency_id, target_car,
          first_day::timestamp at time zone car.timezone,
          (last_day + 1)::timestamp at time zone car.timezone,
          note);
end;
$$;

-- ------------------------------------------------------------- registration

-- The one way a user becomes an owner: by creating a new agency while they
-- belong to none. It cannot be used to join an existing agency.
create function public.register_agency(
  agency_name text, registration text, country text, phone text
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  new_id uuid;
begin
  if not exists (select 1 from public.profiles where id = me and role = 'agency') then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if exists (select 1 from public.agency_members where user_id = me) then
    raise exception 'already_member';
  end if;
  if btrim(coalesce(registration, '')) = '' or btrim(coalesce(phone, '')) = ''
     or country is null then
    raise exception 'missing_details';
  end if;
  insert into public.agencies (name, registration_number, country_code, contact_phone)
  values (btrim(agency_name), btrim(registration), country, btrim(phone))
  returning id into new_id;
  insert into public.agency_members (agency_id, user_id, role) values (new_id, me, 'owner');
  return new_id;
end;
$$;

create function public.submit_agency(target uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.can_manage(target) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if exists (
    select 1 from private.requirement_state(target) s
    where s.car_id is null and not s.is_pending
      and (not s.is_approved or (s.has_expiry and s.approved_until < private.today()))
  ) then
    raise exception 'missing_documents';
  end if;
  update public.agencies
  set status = 'pending', status_reason = null, submitted_at = now()
  where id = target and status in ('pending', 'rejected');
  if not found then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
end;
$$;

create function public.submit_document(
  target uuid, target_car uuid, doc_type text, path text, original_name text, expiry date
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  kind public.document_types;
  new_id uuid;
begin
  if not private.can_manage(target) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select * into kind from public.document_types where key = doc_type;
  if not found
     or (kind.subject = 'car') <> (target_car is not null)
     or (target_car is not null and not exists (
           select 1 from public.cars where id = target_car and agency_id = target))
     or not starts_with(path, target::text || '/')
     or not exists (
           select 1 from storage.objects where bucket_id = 'documents' and name = path)
  then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if kind.has_expiry and (expiry is null or expiry < private.today()) then
    raise exception 'bad_expiry';
  end if;

  -- A newer upload replaces one still waiting for review. An approved version
  -- stays in force until its expiry date or until the new one is approved.
  update public.documents set status = 'superseded'
  where agency_id = target and car_id is not distinct from target_car
    and type_key = doc_type and status = 'pending';

  insert into public.documents
    (agency_id, car_id, type_key, storage_path, file_name, expires_on, uploaded_by)
  values (target, target_car, doc_type, path, left(original_name, 200),
          case when kind.has_expiry then expiry end, auth.uid())
  returning id into new_id;
  return new_id;
end;
$$;

-- ------------------------------------------------------------- admin review

create function public.review_document(target uuid, approve boolean, reason text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  doc public.documents;
begin
  if not private.is_admin() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select * into doc from public.documents where id = target and status = 'pending' for update;
  if not found then
    raise exception 'not_pending';
  end if;
  if approve then
    if doc.expires_on < private.today() then
      raise exception 'bad_expiry';
    end if;
    update public.documents set status = 'superseded'
    where agency_id = doc.agency_id and car_id is not distinct from doc.car_id
      and type_key = doc.type_key and status = 'approved';
  elsif btrim(coalesce(reason, '')) = '' then
    raise exception 'reason_required';
  end if;
  update public.documents
  set status = case when approve then 'approved' else 'rejected' end::public.document_status,
      rejection_reason = case when not approve then btrim(reason) end,
      reviewed_by = auth.uid(), reviewed_at = now()
  where id = target;
end;
$$;

create function public.review_agency(
  target uuid, new_status public.agency_status, reason text default null
)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if new_status = 'approved' and not private.documents_valid(target, null, private.today()) then
    raise exception 'missing_documents';
  end if;
  if new_status in ('rejected', 'suspended') and btrim(coalesce(reason, '')) = '' then
    raise exception 'reason_required';
  end if;
  update public.agencies
  set status = new_status,
      status_reason = case when new_status in ('rejected', 'suspended') then btrim(reason) end
  where id = target;
end;
$$;

create function public.review_car(
  target uuid, new_status public.car_status, reason text default null
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  owner_agency uuid;
begin
  if not private.is_admin() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select agency_id into owner_agency from public.cars where id = target;
  if new_status = 'approved'
     and not private.documents_valid(owner_agency, target, private.today()) then
    raise exception 'missing_documents';
  end if;
  if new_status in ('rejected', 'suspended') and btrim(coalesce(reason, '')) = '' then
    raise exception 'reason_required';
  end if;
  update public.cars
  set status = new_status,
      status_reason = case when new_status in ('rejected', 'suspended') then btrim(reason) end
  where id = target;
end;
$$;

-- Records the view first. The storage policy lets an admin read a file only
-- just after this, so no admin view goes unlogged.
create function public.open_document(target uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  path text;
begin
  if not private.is_admin() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select storage_path into path from public.documents where id = target;
  if not found then
    raise exception 'not_found';
  end if;
  insert into public.document_access_log (document_id, storage_path, admin_id)
  values (target, path, auth.uid());
  return path;
end;
$$;

create function private.just_opened(object_name text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.is_admin() and exists (
    select 1 from public.document_access_log
    where storage_path = object_name and admin_id = (select auth.uid())
      and viewed_at > now() - interval '1 minute'
  );
$$;

-- ------------------------------------------------------------------- staff

create function public.create_invitation(target uuid, invitee text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  token text := encode(extensions.gen_random_bytes(32), 'hex');
  address text := lower(btrim(invitee));
begin
  if not private.can_manage(target) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  update public.agency_invitations set revoked_at = now()
  where agency_id = target and email = address
    and accepted_at is null and revoked_at is null;
  insert into public.agency_invitations (agency_id, email, token_hash)
  values (target, address, encode(extensions.digest(token, 'sha256'), 'hex'));
  return token;
end;
$$;

create function public.revoke_invitation(target uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.agency_invitations set revoked_at = now()
  where id = target and accepted_at is null and private.can_manage(agency_id);
  if not found then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
end;
$$;

create function public.accept_invitation(token text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  invite public.agency_invitations;
begin
  select i.* into invite
  from public.agency_invitations i
  join public.agencies a on a.id = i.agency_id
  join auth.users u on u.id = me and lower(u.email) = i.email
    and u.email_confirmed_at is not null
  where i.token_hash = encode(extensions.digest(token, 'sha256'), 'hex')
    and i.accepted_at is null and i.revoked_at is null
    and i.expires_at > now() and a.status <> 'suspended'
  for update of i;
  if not found then
    raise exception 'bad_invitation';
  end if;
  if not exists (select 1 from public.profiles where id = me and role = 'agency') then
    raise exception 'wrong_account_type';
  end if;
  if exists (select 1 from public.agency_members where user_id = me) then
    raise exception 'already_member';
  end if;
  insert into public.agency_members (agency_id, user_id, role)
  values (invite.agency_id, me, 'staff');
  update public.agency_invitations set accepted_at = now() where id = invite.id;
end;
$$;

create function public.remove_staff(target uuid, member uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not private.can_manage(target) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  delete from public.agency_members
  where agency_id = target and user_id = member and role = 'staff';
  if not found then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
end;
$$;

create function public.list_members(target uuid)
returns table (user_id uuid, full_name text, email text, role public.member_role)
language sql stable security definer set search_path = ''
as $$
  select m.user_id, p.full_name, u.email::text, m.role
  from public.agency_members m
  join public.profiles p on p.id = m.user_id
  join auth.users u on u.id = m.user_id
  where m.agency_id = target
    and (private.is_agency_member(target) or private.is_admin())
  order by m.role, p.full_name;
$$;

-- ---------------------------------------------------------------- triggers

-- The status reason is part of the admin's decision, like the status itself.
create or replace function private.guard_agency_status()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  -- Nested on purpose: the server's role has no access to the private schema,
  -- and Postgres checks that as soon as it plans an expression naming it.
  if current_user in ('anon', 'authenticated') then
    if (new.status is distinct from old.status
        or new.status_reason is distinct from old.status_reason)
       and not private.is_admin() then
      raise exception 'only an admin can change agency status'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

-- Runs after the guard (triggers fire in name order).
create function private.agency_changes()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if old.status = 'approved'
     and (new.name is distinct from old.name
          or new.registration_number is distinct from old.registration_number) then
    new.status := 'pending';
    new.submitted_at := now();
  end if;
  if new.status is distinct from old.status then
    new.rejected_at := case when new.status = 'rejected' then now() end;
  end if;
  return new;
end;
$$;
create trigger z_agency_changes
  before update on public.agencies
  for each row execute function private.agency_changes();

create function private.car_changes()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  branch_currency text;
begin
  select currency into branch_currency from public.branches where id = new.branch_id;
  if tg_op = 'UPDATE' then
    -- Stored amounts would silently change meaning.
    if branch_currency is distinct from old.currency then
      raise exception 'currency_mismatch';
    end if;
    -- A new plate is checked again. A take-down stays in place.
    if upper(btrim(new.plate)) <> upper(btrim(old.plate)) and old.status = 'approved' then
      new.status := 'pending';
    end if;
  end if;
  new.currency := branch_currency;
  return new;
end;
$$;
create trigger car_changes
  before insert or update on public.cars
  for each row execute function private.car_changes();

create function private.check_timezone()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'bad_timezone';
  end if;
  return new;
end;
$$;
create trigger check_timezone
  before insert or update on public.branches
  for each row execute function private.check_timezone();

-- ------------------------------------------------------------------ access

alter table public.document_types enable row level security;
alter table public.document_requirements enable row level security;
alter table public.branches enable row level security;
alter table public.cars enable row level security;
alter table public.car_photos enable row level security;
alter table public.car_blocks enable row level security;
alter table public.documents enable row level security;
alter table public.document_access_log enable row level security;
alter table public.agency_invitations enable row level security;

revoke all on
  public.document_types, public.document_requirements, public.branches, public.cars,
  public.car_photos, public.car_blocks, public.documents, public.document_access_log,
  public.agency_invitations
  from anon, authenticated;
grant all on
  public.document_types, public.document_requirements, public.branches, public.cars,
  public.car_photos, public.car_blocks, public.documents, public.document_access_log,
  public.agency_invitations
  to service_role;

-- Only these agency columns can be written through the API. Status is further
-- limited to admins by the trigger.
revoke update on public.agencies from authenticated;
grant update (name, registration_number, contact_phone, status, status_reason)
  on public.agencies to authenticated;

create policy "owners update agency details" on public.agencies
  for update to authenticated
  using (private.can_manage(id))
  with check (private.can_manage(id));

grant select, insert, update, delete
  on public.document_types, public.document_requirements to authenticated;
create policy "signed-in users read document types" on public.document_types
  for select to authenticated using (true);
create policy "admins manage document types" on public.document_types
  for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "signed-in users read requirements" on public.document_requirements
  for select to authenticated using (true);
create policy "admins manage requirements" on public.document_requirements
  for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

grant select, delete on public.branches to authenticated;
grant insert (agency_id, name, address, city, country_code, latitude, longitude,
              timezone, phone, currency) on public.branches to authenticated;
-- Currency is fixed once set, because car prices are stored in it.
grant update (name, address, city, country_code, latitude, longitude, timezone, phone)
  on public.branches to authenticated;
create policy "members and admins read branches" on public.branches
  for select to authenticated
  using (private.is_agency_member(agency_id) or (select private.is_admin()));
create policy "owners add branches" on public.branches
  for insert to authenticated with check (private.can_manage(agency_id));
create policy "owners update branches" on public.branches
  for update to authenticated
  using (private.can_manage(agency_id)) with check (private.can_manage(agency_id));
create policy "owners remove branches" on public.branches
  for delete to authenticated using (private.can_manage(agency_id));

grant select on public.cars to authenticated;
grant insert (agency_id, branch_id, make, model, year, category, transmission, fuel,
              seats, plate, daily_price_minor, deposit_minor, card_types)
  on public.cars to authenticated;
grant update (branch_id, make, model, year, category, transmission, fuel,
              seats, plate, daily_price_minor, deposit_minor, card_types)
  on public.cars to authenticated;
create policy "members and admins read cars" on public.cars
  for select to authenticated
  using (private.is_agency_member(agency_id) or (select private.is_admin()));
create policy "members add cars" on public.cars
  for insert to authenticated with check (private.can_work(agency_id));
create policy "members update cars" on public.cars
  for update to authenticated
  using (private.can_work(agency_id)) with check (private.can_work(agency_id));

grant select, insert, delete on public.car_photos, public.car_blocks to authenticated;
create policy "members and admins read photos" on public.car_photos
  for select to authenticated
  using (private.is_agency_member(agency_id) or (select private.is_admin()));
create policy "members add photos" on public.car_photos
  for insert to authenticated with check (private.can_work(agency_id));
create policy "members remove photos" on public.car_photos
  for delete to authenticated using (private.can_work(agency_id));
create policy "members and admins read blocks" on public.car_blocks
  for select to authenticated
  using (private.is_agency_member(agency_id) or (select private.is_admin()));
create policy "members add blocks" on public.car_blocks
  for insert to authenticated with check (private.can_work(agency_id));
create policy "members remove blocks" on public.car_blocks
  for delete to authenticated using (private.can_work(agency_id));

-- Documents are only written through submit_document and review_document.
grant select on public.documents to authenticated;
create policy "members and admins read documents" on public.documents
  for select to authenticated
  using (private.is_agency_member(agency_id) or (select private.is_admin()));

grant select on public.document_access_log to authenticated;
create policy "admins read the access log" on public.document_access_log
  for select to authenticated using ((select private.is_admin()));

grant select (id, agency_id, email, expires_at, accepted_at, revoked_at, created_at)
  on public.agency_invitations to authenticated;
create policy "owners read invitations" on public.agency_invitations
  for select to authenticated using (private.can_manage(agency_id));

-- Functions are callable by anyone by default; limit them to signed-in users.
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated, service_role;

-- ----------------------------------------------------------------- storage

-- Both buckets are private. Nobody can overwrite a stored file.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('documents', 'documents', false, 8388608,
   array['application/pdf', 'image/jpeg', 'image/png']),
  ('car-photos', 'car-photos', false, 5242880,
   array['image/jpeg', 'image/png', 'image/webp']);

create policy "members read own documents, admins after logging" on storage.objects
  for select to authenticated
  using (bucket_id = 'documents'
         and (private.folder_access(name, 'read') or private.just_opened(name)));
create policy "owners upload documents" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'documents' and private.folder_access(name, 'manage'));

create policy "members and admins read car photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'car-photos'
         and (private.folder_access(name, 'read') or (select private.is_admin())));
create policy "members upload car photos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'car-photos' and private.folder_access(name, 'work'));
create policy "members delete car photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'car-photos' and private.folder_access(name, 'work'));

-- An agency keeps at least one owner. Deleting the whole agency still works,
-- because cascades do not run as the API user.
create function private.keep_an_owner()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if old.role = 'owner' and current_user in ('anon', 'authenticated')
     and (tg_op = 'DELETE' or new.role <> 'owner' or new.agency_id <> old.agency_id)
     and not exists (
       select 1 from public.agency_members
       where agency_id = old.agency_id and role = 'owner' and user_id <> old.user_id
     ) then
    raise exception 'last_owner';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;
create trigger keep_an_owner
  before update or delete on public.agency_members
  for each row execute function private.keep_an_owner();
