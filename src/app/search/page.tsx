import Link from "next/link";
import { Suspense } from "react";
import { PublicFrame } from "@/components/area";
import { FavoriteButton } from "@/components/favorite-button";
import { Section } from "@/components/fields";
import { CarCard, carName } from "@/components/listing";
import { NearMe } from "@/components/near-me";
import { PriceCalendar } from "@/components/price-calendar";
import { SearchForm } from "@/components/search-form";
import { SearchMap, type MapBranch } from "@/components/search-map";
import { en } from "@/content/en";
import { getCurrentUser } from "@/lib/auth/session";
import { getListings, getSaved, type Listing } from "@/lib/listings";
import { formatMoney, parseMoney } from "@/lib/money";
import {
  addDays,
  datesParams,
  datesProblem,
  daysBetween,
  findPlace,
  formatDay,
  MAX_COMPARE,
  parseSearch,
  placeLabel,
  searchHref,
  toggle,
  type SearchQuery,
} from "@/lib/search";
import { createClient } from "@/lib/supabase/server";

const text = en.search;

function byBranch(cars: Listing[], query: SearchQuery): MapBranch[] {
  const branches = new Map<string, MapBranch>();
  for (const car of cars) {
    const key = `${car.latitude},${car.longitude},${car.agency_name}`;
    const branch = branches.get(key) ?? {
      name: `${car.agency_name}, ${car.branch_name}`,
      lat: car.latitude,
      lng: car.longitude,
      cars: [],
    };
    branch.cars.push({
      name: carName(car),
      price: formatMoney(car.total_minor ?? 0, car.currency),
      href: `/cars/${car.car_id}?${datesParams(query)}`,
    });
    branches.set(key, branch);
  }
  return [...branches.values()];
}

function CompareBar({ query }: { query: SearchQuery }) {
  const { compare } = query;
  if (compare.length === 0) return null;
  const label = en.compare.open(compare.length);
  return (
    <p className="flex gap-4 rounded border-2 border-blue-700 p-3">
      {compare.length > 1 ? (
        <Link href={`/compare?cars=${compare.join(",")}&${datesParams(query)}`} className="underline">
          {label}
        </Link>
      ) : (
        label
      )}
      <Link href={searchHref(query, { compare: [] })} scroll={false} className="underline">
        {en.compare.clear}
      </Link>
    </p>
  );
}

function CompareToggle({ query, carId }: { query: SearchQuery; carId: string }) {
  const chosen = query.compare.includes(carId);
  if (!chosen && query.compare.length >= MAX_COMPARE) return <span>{en.compare.full}</span>;
  return (
    <Link
      href={searchHref(query, { compare: toggle(query.compare, carId) })}
      scroll={false}
      className="underline"
    >
      {chosen ? en.compare.remove : en.compare.add}
    </Link>
  );
}

async function Results({
  query,
  center,
  currency,
  today,
}: {
  query: SearchQuery;
  center: { lat: number; lng: number };
  currency: string;
  today: string;
}) {
  const supabase = await createClient();
  const maxTotal = query.maxPrice ? parseMoney(query.maxPrice, currency) : null;
  const maxDeposit = query.maxDeposit ? parseMoney(query.maxDeposit, currency) : null;
  const badAmount =
    (query.maxPrice && maxTotal === null) || (query.maxDeposit && maxDeposit === null);
  const area = {
    ...center,
    radius_km: query.radius,
    wanted_currency: currency,
    filters: {
      ...(query.categories.length > 0 && { categories: query.categories }),
      ...(query.transmission && { transmission: query.transmission }),
      ...(query.fuel && { fuel: query.fuel }),
      ...(query.minSeats && { min_seats: query.minSeats }),
      ...(maxDeposit !== null && { max_deposit: maxDeposit }),
      ...(query.card && { card: query.card }),
    },
  };
  const dates = { pickup: query.pickup, dropoff: query.dropoff };
  const max_total = maxTotal ?? undefined;
  const [found, nearby, calendar, user] = await Promise.all([
    supabase.rpc("search_cars", { ...area, ...dates, max_total, sort_by: query.sort }),
    supabase.rpc("search_nearby_dates", { ...area, ...dates, max_total }),
    supabase.rpc("search_price_calendar", { ...area, month_start: `${query.month}-01` }),
    getCurrentUser(),
  ]);
  if (found.error) throw found.error;
  if (nearby.error) throw nearby.error;
  if (calendar.error) throw calendar.error;

  const ids = found.data.map((row) => row.car_id);
  const [cars, saved] = await Promise.all([
    getListings(supabase, ids, dates),
    getSaved(supabase, user, ids),
  ]);
  const distance = new Map(found.data.map((row) => [row.car_id, row.distance_km]));
  const length = daysBetween(query.pickup, query.dropoff);

  return (
    <>
      {badAmount && (
        <p role="alert" className="text-red-600">
          {text.badAmount}
        </p>
      )}
      <CompareBar query={query} />
      <Section title={text.nearbyDates}>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {nearby.data.map((row) => {
            const pickup = addDays(query.pickup, row.shift);
            const dropoff = addDays(query.dropoff, row.shift);
            return (
              <li
                key={row.shift}
                data-shift={row.shift}
                className={`rounded border p-2 text-sm ${
                  row.shift === 0 ? "border-2 border-blue-700" : "border-gray-300"
                }`}
              >
                {row.cars > 0 && row.shift !== 0 ? (
                  <Link
                    href={searchHref(query, { pickup, dropoff })}
                    scroll={false}
                    className="underline"
                  >
                    {formatDay(pickup)} – {formatDay(dropoff)}
                  </Link>
                ) : (
                  <span>
                    {formatDay(pickup)} – {formatDay(dropoff)}
                  </span>
                )}
                <span className="block">
                  {row.cars > 0
                    ? `${text.from} ${formatMoney(row.lowest_total_minor, currency)}`
                    : text.noCars}
                </span>
                {row.shift === 0 && <span className="sr-only">{text.chosen}</span>}
              </li>
            );
          })}
        </ul>
      </Section>
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title={text.results}>
          {cars.length === 0 ? (
            <p>{text.noResults}</p>
          ) : (
            <>
              <p data-testid="count">{text.count(cars.length)}</p>
              {ids.length === 100 && <p>{text.limited}</p>}
              <p className="text-sm">{en.listing.totalNote}</p>
            </>
          )}
          <ul className="flex flex-col gap-3">
            {cars.map((car) => (
              <CarCard key={car.car_id} car={car} dates={dates} distanceKm={distance.get(car.car_id)}>
                <CompareToggle query={query} carId={car.car_id} />
                <FavoriteButton carId={car.car_id} saved={saved} signedIn={user !== null} />
              </CarCard>
            ))}
          </ul>
        </Section>
        <div className="flex flex-col gap-4">
          <SearchMap
            key={searchHref(query, { compare: [], month: "" })}
            center={center}
            branches={byBranch(cars, query)}
            query={query}
          />
          <Section title={en.priceCalendar.title}>
            <p>{en.priceCalendar.area}</p>
            <PriceCalendar
              month={query.month}
              firstMonth={today.slice(0, 7)}
              prices={calendar.data}
              currency={currency}
              range={dates}
              monthHref={(month) => searchHref(query, { month })}
              dayHref={(day) => searchHref(query, { pickup: day, dropoff: addDays(day, length) })}
            />
          </Section>
        </div>
      </div>
    </>
  );
}

async function Content({ searchParams }: PageProps<"/search">) {
  const params = await searchParams;
  const supabase = await createClient();
  const today = new Date().toISOString().slice(0, 10);
  const query = parseSearch(params, today);
  const [places, user] = await Promise.all([supabase.rpc("search_places"), getCurrentUser()]);
  if (places.error) throw places.error;

  const place = query.place ? findPlace(places.data, query.place) : undefined;
  const center = place
    ? { lat: place.latitude, lng: place.longitude }
    : query.place
      ? null
      : query.point;
  const problem = datesProblem(query, today);

  let currencies: string[] = [];
  if (center && !problem) {
    const found = await supabase.rpc("search_currencies", { ...center, radius_km: query.radius });
    if (found.error) throw found.error;
    currencies = found.data.map((row) => row.currency);
  }
  const currency = currencies.includes(query.currency) ? query.currency : (currencies[0] ?? "");

  return (
    <PublicFrame title={text.title} user={user}>
      <SearchForm
        key={searchHref(query)}
        query={query}
        places={places.data}
        currencies={currencies}
        currency={currency}
        today={today}
      />
      <NearMe query={query} />
      {problem ? (
        <p role="alert" className="text-red-600">
          {text.dates[problem]}
        </p>
      ) : center && currency ? (
        <Results query={query} center={center} currency={currency} today={today} />
      ) : (
        <>
          <p role="status">
            {center ? text.nothingNear : query.place ? text.unknownPlace : text.start}
          </p>
          {places.data.length > 0 && (
            <Section title={text.cities}>
              <ul className="flex flex-wrap gap-4">
                {places.data.map((option) => (
                  <li key={placeLabel(option)}>
                    <Link
                      href={searchHref(query, { place: placeLabel(option), currency: "" })}
                      className="underline"
                    >
                      {placeLabel(option)}
                    </Link>{" "}
                    ({text.count(option.cars)})
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </>
      )}
    </PublicFrame>
  );
}

export default function SearchPage(props: PageProps<"/search">) {
  return (
    <Suspense>
      <Content {...props} />
    </Suspense>
  );
}
