import { Constants, type Database } from "@/lib/supabase/database.types";

// Everything a search needs is in the address, so any search can be shared.
type Enums = Database["public"]["Enums"];
const enums = Constants.public.Enums;

export const RADII = [5, 10, 25, 50, 100, 200];
export const MAX_COMPARE = 4;
const MAX_DAYS = 90;

export type SearchQuery = {
  place: string;
  // Used when no place is given: "near me" or the middle of the map.
  point: { lat: number; lng: number } | null;
  radius: number;
  pickup: string;
  dropoff: string;
  categories: Enums["car_category"][];
  transmission: Enums["transmission"] | null;
  fuel: Enums["fuel_type"] | null;
  minSeats: number | null;
  // Kept as typed: reading an amount needs its currency.
  maxPrice: string;
  maxDeposit: string;
  card: Enums["card_type"] | null;
  currency: string;
  sort: "price" | "distance";
  month: string;
  compare: string[];
};

type Params = Record<string, string | string[] | undefined>;

const all = (value: string | string[] | undefined) =>
  value === undefined ? [] : Array.isArray(value) ? value : [value];
const one = (value: string | string[] | undefined) => (all(value)[0] ?? "").trim().slice(0, 200);

function oneOf<T extends string>(value: string, allowed: readonly T[]): T | null {
  return (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

export function isDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export function addDays(day: string, by: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + by * 86_400_000).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export function parseDates(params: Params, today: string) {
  const pickup = isDay(one(params.pickup)) ? one(params.pickup) : addDays(today, 1);
  const dropoff = isDay(one(params.return)) ? one(params.return) : addDays(pickup, 3);
  return { pickup, dropoff };
}

// The database refuses these too; this is for telling the person why.
export function datesProblem(
  { pickup, dropoff }: { pickup: string; dropoff: string },
  today: string,
): "past" | "order" | "long" | null {
  // One day of slack, because today depends on the branch's time zone.
  if (pickup < addDays(today, -1)) return "past";
  const days = daysBetween(pickup, dropoff);
  return days < 0 ? "order" : days > MAX_DAYS ? "long" : null;
}

export function parseIds(value: string | string[] | undefined): string[] {
  const ids = all(value)
    .flatMap((text) => text.split(","))
    .filter((id) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id));
  return [...new Set(ids)].slice(0, MAX_COMPARE);
}

export function parseSearch(params: Params, today: string): SearchQuery {
  const number = (name: string) => {
    const text = one(params[name]);
    return /^-?\d{1,3}(\.\d+)?$/.test(text) ? Number(text) : null;
  };
  const lat = number("lat");
  const lng = number("lng");
  const radius = number("radius");
  const seats = number("seats");
  const month = one(params.month);
  const { pickup, dropoff } = parseDates(params, today);
  return {
    place: one(params.place),
    point:
      lat !== null && lng !== null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
        ? { lat, lng }
        : null,
    radius: radius !== null && RADII.includes(radius) ? radius : 25,
    pickup,
    dropoff,
    categories: enums.car_category.filter((value) => all(params.category).includes(value)),
    transmission: oneOf(one(params.transmission), enums.transmission),
    fuel: oneOf(one(params.fuel), enums.fuel_type),
    minSeats: seats !== null && Number.isInteger(seats) && seats > 0 ? seats : null,
    maxPrice: one(params.maxPrice),
    maxDeposit: one(params.maxDeposit),
    card: oneOf(one(params.card), enums.card_type),
    currency: /^[A-Z]{3}$/.test(one(params.currency)) ? one(params.currency) : "",
    sort: one(params.sort) === "distance" ? "distance" : "price",
    month: /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : pickup.slice(0, 7),
    compare: parseIds(params.compare),
  };
}

export function searchHref(query: SearchQuery, changes: Partial<SearchQuery> = {}): string {
  const next = { ...query, ...changes };
  // Moving the dates moves the calendar too, unless a month was chosen.
  if (changes.pickup && !changes.month) next.month = changes.pickup.slice(0, 7);
  const params = new URLSearchParams();
  if (next.place) params.set("place", next.place);
  else if (next.point) {
    params.set("lat", String(next.point.lat));
    params.set("lng", String(next.point.lng));
  }
  params.set("radius", String(next.radius));
  params.set("pickup", next.pickup);
  params.set("return", next.dropoff);
  for (const category of next.categories) params.append("category", category);
  const optional = {
    transmission: next.transmission,
    fuel: next.fuel,
    seats: next.minSeats,
    maxPrice: next.maxPrice,
    maxDeposit: next.maxDeposit,
    card: next.card,
    currency: next.currency,
    sort: next.sort === "price" ? "" : next.sort,
    month: next.month === next.pickup.slice(0, 7) ? "" : next.month,
    compare: next.compare.join(","),
  };
  for (const [name, value] of Object.entries(optional)) if (value) params.set(name, String(value));
  return `/search?${params}`;
}

export function datesParams({ pickup, dropoff }: { pickup: string; dropoff: string }): string {
  return new URLSearchParams({ pickup, return: dropoff }).toString();
}

export function toggle(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id];
}

type Place = { city: string; country_code: string };

export const placeLabel = (place: Place) => `${place.city}, ${place.country_code}`;

// Accepts "London, GB" from the list, or just "london".
export function findPlace<T extends Place>(places: T[], typed: string): T | undefined {
  const wanted = typed.trim().toLowerCase();
  return (
    places.find((place) => placeLabel(place).toLowerCase() === wanted) ??
    places.find((place) => place.city.toLowerCase() === wanted)
  );
}

type DayPrice = { day: string; lowest_price_minor: number | null };

// The days in the cheapest third of the month's price range.
export function cheaperDays(days: DayPrice[]): Set<string> {
  const priced = days.filter((d) => d.lowest_price_minor !== null);
  const prices = priced.map((d) => d.lowest_price_minor!);
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  if (!(high > low)) return new Set();
  const limit = low + (high - low) / 3;
  return new Set(priced.filter((d) => d.lowest_price_minor! <= limit).map((d) => d.day));
}

export function formatDay(day: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${day}T00:00:00Z`));
}
