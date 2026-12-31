import Link from "next/link";
import { Suspense } from "react";
import { PublicFrame } from "@/components/area";
import { cardsText, carName, excessText, insuranceText, Total } from "@/components/listing";
import { en } from "@/content/en";
import { getCurrentUser } from "@/lib/auth/session";
import { getListings, type Listing } from "@/lib/listings";
import { formatMoney } from "@/lib/money";
import { datesParams, datesProblem, formatDay, parseDates, parseIds, toggle } from "@/lib/search";
import { createClient } from "@/lib/supabase/server";

// Only when every total is in one currency, or "lowest" would mean nothing.
function lowestTotal(cars: Listing[]): number | null {
  const free = cars.filter((car) => car.is_free && car.total_minor !== null);
  if (free.length < 2 || new Set(free.map((car) => car.currency)).size > 1) return null;
  return Math.min(...free.map((car) => car.total_minor!));
}

async function Content({ searchParams }: PageProps<"/compare">) {
  const params = await searchParams;
  const supabase = await createClient();
  const today = new Date().toISOString().slice(0, 10);
  const dates = parseDates(params, today);
  const problem = datesProblem(dates, today);
  const ids = parseIds(params.cars);
  const [cars, user] = await Promise.all([
    getListings(supabase, ids, dates),
    getCurrentUser(),
  ]);

  const text = en.listing;
  const lowest = lowestTotal(cars);
  const rows: [string, (car: Listing) => React.ReactNode][] = [
    [
      text.totalRow,
      (car) => (
        <>
          <Total car={car} />
          {car.is_free && lowest !== null && car.total_minor === lowest && (
            <span className="bg-green-200 px-2 text-black">{en.compare.lowest}</span>
          )}
        </>
      ),
    ],
    [text.deposit, (car) => formatMoney(car.deposit_minor, car.currency)],
    [text.cards, cardsText],
    [text.insurance, insuranceText],
    [text.excess, excessText],
    [en.cars.category, (car) => en.cars.categories[car.category]],
    [en.cars.transmission, (car) => en.cars.transmissions[car.transmission]],
    [en.cars.fuel, (car) => en.cars.fuels[car.fuel]],
    [text.seats, (car) => car.seats],
    [text.year, (car) => car.year],
    [text.agency, (car) => car.agency_name],
    [text.pickupPlace, (car) => `${car.branch_name}, ${car.city}`],
    [text.rating, () => text.noRating],
  ];
  return (
    <PublicFrame title={en.compare.title} user={user}>
      <p>
        {formatDay(dates.pickup)} – {formatDay(dates.dropoff)}
      </p>
      {problem && (
        <p role="alert" className="text-red-600">
          {en.search.dates[problem]}
        </p>
      )}
      {cars.length < ids.length && <p role="status">{en.compare.missing}</p>}
      {cars.length === 0 ? (
        <p>{en.compare.none}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr>
                <th scope="col" className="p-2">
                  {en.compare.feature}
                </th>
                {cars.map((car) => (
                  <th key={car.car_id} scope="col" className="min-w-40 p-2 align-top">
                    <Link href={`/cars/${car.car_id}?${datesParams(dates)}`} className="underline">
                      {carName(car)}
                    </Link>
                    <Link
                      href={`/compare?cars=${toggle(ids, car.car_id).join(",")}&${datesParams(dates)}`}
                      className="block text-sm font-normal underline"
                    >
                      {en.compare.remove}
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, value]) => (
                <tr key={label} className="border-t border-gray-300">
                  <th scope="row" className="p-2 align-top">
                    {label}
                  </th>
                  {cars.map((car) => (
                    <td key={car.car_id} className="p-2 align-top">
                      {value(car)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-sm">{text.totalNote}</p>
    </PublicFrame>
  );
}

export default function ComparePage(props: PageProps<"/compare">) {
  return (
    <Suspense>
      <Content {...props} />
    </Suspense>
  );
}
