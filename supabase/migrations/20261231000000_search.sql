-- Phase 3: public search, dated prices, insurance terms, favorites.
--
-- Visitors never read the cars, branches or agencies tables. They only call
-- the functions below, which return listed cars and public columns: no plates,
-- registration numbers, phone numbers or documents.

create type public.insurance_cover as enum ('third_party', 'collision', 'comprehensive');

-- Empty means the agency has not stated it yet, and is shown that way.
alter table public.cars
  add column insurance public.insurance_cover,
  add column excess_minor bigint check (excess_minor >= 0);
grant insert (insurance, excess_minor), update (insurance, excess_minor)
  on public.cars to authenticated;

-- ------------------------------------------------------------ dated prices

-- Replaces the car's daily price on these days, both included.
create table public.car_prices (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null,
  car_id uuid not null,
  first_day date not null,
  last_day date not null,
  daily_price_minor bigint not null check (daily_price_minor > 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  created_at timestamptz not null default now(),
  foreign key (car_id, agency_id) references public.cars (id, agency_id) on delete cascade,
  constraint car_prices_dates check (last_day >= first_day and last_day - first_day <= 730),
  constraint car_prices_no_overlap
    exclude using gist (car_id with =, daterange(first_day, last_day, '[]') with &&)
);

-- The currency always comes from the car, whose own currency never changes.
create function private.car_price_currency()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  select currency into new.currency from public.cars where id = new.car_id;
  return new;
end;
$$;
create trigger car_price_currency
  before insert or update on public.car_prices
  for each row execute function private.car_price_currency();

alter table public.car_prices enable row level security;
revoke all on public.car_prices from anon, authenticated;
grant all on public.car_prices to service_role;
grant select, delete on public.car_prices to authenticated;
grant insert (agency_id, car_id, first_day, last_day, daily_price_minor)
  on public.car_prices to authenticated;
create policy "members and admins read prices" on public.car_prices
  for select to authenticated
  using (private.is_agency_member(agency_id) or (select private.is_admin()));
create policy "members add prices" on public.car_prices
  for insert to authenticated with check (private.can_work(agency_id));
create policy "members remove prices" on public.car_prices
  for delete to authenticated using (private.can_work(agency_id));

-- ------------------------------------------------- one rule for availability

-- The last day a car may be listed, or null when it may not be listed at all:
-- agency and car approved, and every required document approved.
create function private.listed_until(target_car uuid)
returns date
language sql stable security definer set search_path = ''
as $$
  select (
    select case
      when bool_and(s.is_approved and (not s.has_expiry or s.approved_until is not null))
             is not false
      then coalesce(min(s.approved_until) filter (where s.has_expiry), 'infinity'::date)
    end
    from private.requirement_state(c.agency_id) s
    where s.car_id is null or s.car_id = c.id
  )
  from public.cars c
  join public.agencies a on a.id = c.agency_id
  where c.id = target_car and a.status = 'approved' and c.status = 'approved';
$$;

create function private.window_is_free(
  target_car uuid, valid_until date, from_at timestamptz, to_at timestamptz
)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    to_at > from_at
    and valid_until >= greatest(private.today(), (to_at at time zone 'utc')::date)
    and not exists (
      select 1 from public.car_blocks k
      where k.car_id = target_car
        and tstzrange(k.starts_at, k.ends_at) && tstzrange(from_at, to_at)
    ), false);
$$;

-- Same rule and same callers as before, now shared with search.
create or replace function public.car_is_available(
  target_car uuid, from_at timestamptz, to_at timestamptz
)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select private.window_is_free(c.id, private.listed_until(c.id), from_at, to_at)
    from public.cars c
    where c.id = target_car
      and (private.is_agency_member(c.agency_id) or private.is_admin())
  ), false);
$$;

-- Whole days in the branch's time zone, both included, none in the past.
create function private.days_are_free(
  target_car uuid, valid_until date, zone text, first_day date, last_day date
)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select first_day >= (now() at time zone zone)::date
    and private.window_is_free(
      target_car, valid_until,
      first_day::timestamp at time zone zone,
      (last_day + 1)::timestamp at time zone zone);
$$;

-- ------------------------------------------------------------------ prices

create function private.day_price(target_car uuid, on_day date)
returns bigint
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (select p.daily_price_minor from public.car_prices p
     where p.car_id = target_car
       and daterange(p.first_day, p.last_day, '[]') @> on_day),
    (select c.daily_price_minor from public.cars c where c.id = target_car));
$$;

-- A rental is charged per 24 hours from the pickup day, and at least one day.
-- Null for periods that cannot be searched.
create function private.rental_days(pickup date, dropoff date)
returns integer
language sql immutable set search_path = ''
as $$
  select case when dropoff between pickup and pickup + 90
    then greatest(1, dropoff - pickup) end;
$$;

create function private.rental_total(target_car uuid, pickup date, days integer)
returns bigint
language sql stable security definer set search_path = ''
as $$
  select sum(private.day_price(target_car, pickup + n))::bigint
  from generate_series(0, days - 1) n;
$$;

-- ------------------------------------------------------------------ search

create function private.distance_km(
  lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision
)
returns double precision
language sql immutable set search_path = ''
as $$
  select 2 * 6371 * asin(least(1, sqrt(
    sin(radians(lat2 - lat1) / 2) ^ 2
    + cos(radians(lat1)) * cos(radians(lat2)) * sin(radians(lng2 - lng1) / 2) ^ 2)));
$$;

-- Listed cars near a point that match every filter not depending on dates.
-- Filters: categories (array), transmission, fuel, min_seats, max_deposit, card.
create function private.candidates(
  lat double precision, lng double precision, radius_km double precision,
  wanted_currency text, filters jsonb
)
returns table (car_id uuid, distance_km double precision, zone text, valid_until date)
language sql stable security definer set search_path = ''
as $$
  with near as materialized (
    select c.id, d.km, b.timezone
    from public.cars c
    join public.agencies a on a.id = c.agency_id
    join public.branches b on b.id = c.branch_id
    cross join lateral (
      select private.distance_km(lat, lng, b.latitude, b.longitude) as km
    ) d
    where a.status = 'approved' and c.status = 'approved'
      and d.km <= least(radius_km, 200)
      and (wanted_currency is null or c.currency = wanted_currency)
      and (filters -> 'categories' is null or filters -> 'categories' ? c.category::text)
      and (filters ->> 'transmission' is null or c.transmission::text = filters ->> 'transmission')
      and (filters ->> 'fuel' is null or c.fuel::text = filters ->> 'fuel')
      and (filters ->> 'min_seats' is null or c.seats >= (filters ->> 'min_seats')::integer)
      and (filters ->> 'max_deposit' is null
           or c.deposit_minor <= (filters ->> 'max_deposit')::bigint)
      and (filters ->> 'card' is null or filters ->> 'card' = any (c.card_types::text[]))
  )
  select n.id, n.km, n.timezone, v.until
  from near n
  cross join lateral (select private.listed_until(n.id) as until) v
  where v.until is not null;
$$;

-- Cities where something is listed, for the location field.
create function public.search_places()
returns table (city text, country_code text, latitude double precision,
               longitude double precision, cars integer)
language sql stable security definer set search_path = ''
as $$
  select min(btrim(b.city)), b.country_code, avg(b.latitude), avg(b.longitude), count(*)::integer
  from public.cars c
  join public.branches b on b.id = c.branch_id
  where private.listed_until(c.id) >= private.today()
  group by lower(btrim(b.city)), b.country_code
  order by 1, 2
  limit 500;
$$;

-- Amounts in different currencies cannot be compared, so a search uses one.
create function public.search_currencies(
  lat double precision, lng double precision, radius_km double precision
)
returns table (currency text)
language sql stable security definer set search_path = ''
as $$
  select c.currency
  from private.candidates(lat, lng, radius_km, null, '{}') k
  join public.cars c on c.id = k.car_id
  group by c.currency
  order by min(k.distance_km), c.currency;
$$;

create function public.search_cars(
  lat double precision, lng double precision, radius_km double precision,
  pickup date, dropoff date, wanted_currency text,
  filters jsonb default '{}', max_total bigint default null, sort_by text default 'price'
)
returns table (car_id uuid, distance_km double precision, total_minor bigint)
language sql stable security definer set search_path = ''
as $$
  select k.car_id, k.distance_km, t.total
  from private.candidates(lat, lng, radius_km, wanted_currency, filters) k
  cross join lateral (
    select private.rental_total(k.car_id, pickup, private.rental_days(pickup, dropoff)) as total
  ) t
  where wanted_currency is not null and t.total is not null
    and (max_total is null or t.total <= max_total)
    and private.days_are_free(k.car_id, k.valid_until, k.zone, pickup, dropoff)
  order by case when sort_by = 'distance' then k.distance_km end, t.total, k.distance_km, k.car_id
  limit 100;
$$;

-- The same rental moved by up to three days either way.
create function public.search_nearby_dates(
  lat double precision, lng double precision, radius_km double precision,
  pickup date, dropoff date, wanted_currency text,
  filters jsonb default '{}', max_total bigint default null
)
returns table (shift integer, cars integer, lowest_total_minor bigint)
language sql stable security definer set search_path = ''
as $$
  with near as materialized (
    select * from private.candidates(lat, lng, radius_km, wanted_currency, filters)
  )
  select s.shift, count(m.total)::integer, min(m.total)
  from generate_series(-3, 3) s(shift)
  left join lateral (
    select t.total
    from near k
    cross join lateral (
      select private.rental_total(
        k.car_id, pickup + s.shift, private.rental_days(pickup, dropoff)) as total
    ) t
    where wanted_currency is not null
      and (max_total is null or t.total <= max_total)
      and private.days_are_free(
        k.car_id, k.valid_until, k.zone, pickup + s.shift, dropoff + s.shift)
  ) m on true
  group by s.shift
  order by s.shift;
$$;

-- The lowest daily price among cars free on each day of a month.
create function public.search_price_calendar(
  lat double precision, lng double precision, radius_km double precision,
  month_start date, wanted_currency text, filters jsonb default '{}'
)
returns table (day date, lowest_price_minor bigint)
language sql stable security definer set search_path = ''
as $$
  with near as materialized (
    select * from private.candidates(lat, lng, radius_km, wanted_currency, filters)
  ), days as (
    select month_start + n as day
    from generate_series(0, 30) n
    where date_trunc('month', month_start + n) = date_trunc('month', month_start::timestamp)
  )
  select d.day, min(private.day_price(k.car_id, d.day))
  from days d
  left join near k
    on wanted_currency is not null
   and private.days_are_free(k.car_id, k.valid_until, k.zone, d.day, d.day)
  group by d.day
  order by d.day;
$$;

-- One listed car, day by day. A day that is not free has no price.
create function public.car_price_calendar(target_car uuid, month_start date)
returns table (day date, lowest_price_minor bigint)
language sql stable security definer set search_path = ''
as $$
  select month_start + n,
         case when private.days_are_free(c.id, v.until, b.timezone, month_start + n, month_start + n)
           then private.day_price(c.id, month_start + n) end
  from public.cars c
  join public.branches b on b.id = c.branch_id
  cross join lateral (select private.listed_until(c.id) as until) v
  cross join generate_series(0, 30) n
  where c.id = target_car and v.until >= private.today()
    and date_trunc('month', month_start + n) = date_trunc('month', month_start::timestamp)
  order by n;
$$;

-- What the public sees of listed cars. Others are left out of the result.
create function public.car_listings(ids uuid[], pickup date, dropoff date)
returns table (
  car_id uuid, agency_name text, branch_name text, address text, city text,
  country_code text, latitude double precision, longitude double precision, timezone text,
  make text, model text, year integer, category public.car_category,
  transmission public.transmission, fuel public.fuel_type, seats integer,
  currency text, days integer, total_minor bigint, deposit_minor bigint,
  card_types public.card_type[], insurance public.insurance_cover, excess_minor bigint,
  photo_paths text[], is_free boolean
)
language sql stable security definer set search_path = ''
as $$
  select c.id, a.name, b.name, b.address, b.city, b.country_code, b.latitude, b.longitude,
         b.timezone, c.make, c.model, c.year, c.category, c.transmission, c.fuel, c.seats,
         c.currency, r.days, private.rental_total(c.id, pickup, r.days), c.deposit_minor,
         c.card_types, c.insurance, c.excess_minor,
         array(select p.storage_path from public.car_photos p
               where p.car_id = c.id order by p.created_at, p.id),
         r.days is not null
           and private.days_are_free(c.id, v.until, b.timezone, pickup, dropoff)
  from public.cars c
  join public.agencies a on a.id = c.agency_id
  join public.branches b on b.id = c.branch_id
  cross join lateral (select private.listed_until(c.id) as until) v
  cross join lateral (select private.rental_days(pickup, dropoff) as days) r
  where c.id = any (ids[1:100]) and v.until >= private.today();
$$;

revoke execute on function
  public.search_places(),
  public.search_currencies(double precision, double precision, double precision),
  public.search_cars(double precision, double precision, double precision, date, date, text, jsonb, bigint, text),
  public.search_nearby_dates(double precision, double precision, double precision, date, date, text, jsonb, bigint),
  public.search_price_calendar(double precision, double precision, double precision, date, text, jsonb),
  public.car_price_calendar(uuid, date),
  public.car_listings(uuid[], date, date)
  from public;
grant execute on function
  public.search_places(),
  public.search_currencies(double precision, double precision, double precision),
  public.search_cars(double precision, double precision, double precision, date, date, text, jsonb, bigint, text),
  public.search_nearby_dates(double precision, double precision, double precision, date, date, text, jsonb, bigint),
  public.search_price_calendar(double precision, double precision, double precision, date, text, jsonb),
  public.car_price_calendar(uuid, date),
  public.car_listings(uuid[], date, date)
  to anon, authenticated, service_role;

-- --------------------------------------------------------------- favorites

create function private.is_customer()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'customer'
  );
$$;

create table public.favorites (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  car_id uuid not null references public.cars (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, car_id)
);
create index favorites_car_id_idx on public.favorites (car_id);

alter table public.favorites enable row level security;
revoke all on public.favorites from anon, authenticated;
grant all on public.favorites to service_role;
grant select, delete on public.favorites to authenticated;
grant insert (car_id) on public.favorites to authenticated;
create policy "customers read own favorites" on public.favorites
  for select to authenticated using (user_id = (select auth.uid()));
create policy "customers save listed cars" on public.favorites
  for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.is_customer())
              and private.listed_until(car_id) is not null);
create policy "customers remove own favorites" on public.favorites
  for delete to authenticated using (user_id = (select auth.uid()));

-- ------------------------------------------------------------------ photos

-- Photos of listed cars are public; the bucket itself stays private.
create function private.is_listed_photo(object_name text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.car_photos p
    where p.storage_path = object_name
      and private.listed_until(p.car_id) >= private.today()
  );
$$;

-- Storage policies run as the visitor. The API does not expose this schema,
-- and only the one function a visitor's policy needs may be run by visitors.
revoke execute on all functions in schema private from public;
grant execute on all functions in schema private to authenticated, service_role;
grant usage on schema private to anon;
grant execute on function private.is_listed_photo(text) to anon;

create policy "anyone reads photos of listed cars" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'car-photos' and private.is_listed_photo(name));
