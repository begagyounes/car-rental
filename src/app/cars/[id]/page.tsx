import Form from "next/form";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PublicFrame } from "@/components/area";
import { FavoriteButton } from "@/components/favorite-button";
import { Field, Section } from "@/components/fields";
import { cardsText, carName, excessText, insuranceText, Total } from "@/components/listing";
import { PriceCalendar } from "@/components/price-calendar";
import { en } from "@/content/en";
import { getCurrentUser } from "@/lib/auth/session";
import { parseMonth } from "@/lib/calendar";
import { getListings, getSaved } from "@/lib/listings";
import { formatMoney } from "@/lib/money";
import {
  addDays,
  datesParams,
  datesProblem,
  daysBetween,
  parseDates,
  parseIds,
} from "@/lib/search";
import { createClient } from "@/lib/supabase/server";

async function Content({ params, searchParams }: PageProps<"/cars/[id]">) {
  const id = parseIds((await params).id)[0];
  if (!id) notFound();
  const query = await searchParams;
  const supabase = await createClient();
  const today = new Date().toISOString().slice(0, 10);
  const dates = parseDates(query, today);
  const problem = datesProblem(dates, today);
  const month = parseMonth(query.month, dates.pickup.slice(0, 7));

  const [listings, calendar, user] = await Promise.all([
    getListings(supabase, [id], dates, { allPhotos: true }),
    supabase.rpc("car_price_calendar", { target_car: id, month_start: `${month}-01` }),
    getCurrentUser(),
  ]);
  const car = listings[0];
  if (!car) notFound();
  if (calendar.error) throw calendar.error;
  const saved = await getSaved(supabase, user, [id]);

  const text = en.listing;
  const length = Math.max(0, daysBetween(dates.pickup, dates.dropoff));
  const details = [
    [en.cars.category, en.cars.categories[car.category]],
    [text.year, car.year],
    [en.cars.transmission, en.cars.transmissions[car.transmission]],
    [en.cars.fuel, en.cars.fuels[car.fuel]],
    [text.seats, car.seats],
    [text.deposit, formatMoney(car.deposit_minor, car.currency)],
    [text.cards, cardsText(car)],
    [text.insurance, insuranceText(car)],
    [text.excess, excessText(car)],
    [text.agency, car.agency_name],
    [text.pickupPlace, `${car.branch_name}, ${car.address}, ${car.city}, ${car.country_code}`],
    [text.rating, text.noRating],
  ];
  return (
    <PublicFrame title={carName(car)} user={user}>
      {car.photos.length > 0 && (
        <ul className="flex flex-wrap gap-3">
          {car.photos.map((photo) => (
            <li key={photo}>
              <Image src={photo} alt={en.cars.photoAlt} width={320} height={240} unoptimized />
            </li>
          ))}
        </ul>
      )}
      {problem ? (
        <p role="alert" className="text-red-600">
          {en.search.dates[problem]}
        </p>
      ) : (
        <div data-testid="total">
          <Total car={car} />
        </div>
      )}
      <p className="text-sm">{text.totalNote}</p>
      <FavoriteButton carId={id} saved={saved} signedIn={user !== null} />

      <Section title={text.changeDates}>
        <Form
          key={datesParams(dates)}
          action={`/cars/${id}`}
          className="flex flex-wrap items-end gap-3"
        >
          <Field label={en.search.pickup} name="pickup" type="date" min={today} defaultValue={dates.pickup} />
          <Field label={en.search.dropoff} name="return" type="date" min={today} defaultValue={dates.dropoff} />
          <button type="submit" className="rounded bg-blue-700 px-4 py-2 text-white">
            {text.showDates}
          </button>
        </Form>
      </Section>

      <Section title={text.specifications}>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1">
          {details.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="font-semibold">{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section title={en.priceCalendar.title}>
        <p>{en.priceCalendar.car}</p>
        <PriceCalendar
          month={month}
          firstMonth={today.slice(0, 7)}
          prices={calendar.data}
          currency={car.currency}
          range={dates}
          monthHref={(next) => `/cars/${id}?${datesParams(dates)}&month=${next}`}
          dayHref={(day) =>
            `/cars/${id}?${datesParams({ pickup: day, dropoff: addDays(day, length) })}`
          }
        />
      </Section>
    </PublicFrame>
  );
}

export default function CarPage(props: PageProps<"/cars/[id]">) {
  return (
    <Suspense>
      <Content {...props} />
    </Suspense>
  );
}
