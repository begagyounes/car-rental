import Image from "next/image";
import Link from "next/link";
import { en } from "@/content/en";
import type { Listing } from "@/lib/listings";
import { formatMoney } from "@/lib/money";
import { datesParams } from "@/lib/search";

const text = en.listing;

export const carName = (car: Listing) => `${car.make} ${car.model}`;

export function insuranceText(car: Listing): string {
  return car.insurance ? en.cars.insurances[car.insurance] : text.notStated;
}

export function excessText(car: Listing): string {
  return car.excess_minor === null ? text.notStated : formatMoney(car.excess_minor, car.currency);
}

export function cardsText(car: Listing): string {
  return car.card_types.map((card) => en.cars.cardTypes[card]).join(", ");
}

export function Total({ car }: { car: Listing }) {
  if (!car.is_free || car.total_minor === null || car.days === null) {
    return <p>{text.notFree}</p>;
  }
  return (
    <p>
      <strong className="text-lg">{formatMoney(car.total_minor, car.currency)}</strong>{" "}
      {text.total(car.days)}
    </p>
  );
}

export function CarCard({
  car,
  dates,
  distanceKm,
  children,
}: {
  car: Listing;
  dates: { pickup: string; dropoff: string };
  distanceKm?: number;
  children?: React.ReactNode;
}) {
  return (
    <li
      aria-label={carName(car)}
      data-car={car.car_id}
      className="flex flex-col gap-3 rounded border border-gray-300 p-3 sm:flex-row"
    >
      {car.photos[0] && (
        <Image
          src={car.photos[0]}
          alt={en.cars.photoAlt}
          width={160}
          height={120}
          unoptimized
          className="h-30 w-40 object-cover"
        />
      )}
      <div className="flex flex-1 flex-col gap-1">
        <h3 className="font-semibold">
          <Link href={`/cars/${car.car_id}?${datesParams(dates)}`} className="underline">
            {carName(car)} ({car.year})
          </Link>
        </h3>
        <Total car={car} />
        <p>
          {en.cars.categories[car.category]}, {en.cars.transmissions[car.transmission]},{" "}
          {en.cars.fuels[car.fuel]}, {car.seats} {text.seats.toLowerCase()}
        </p>
        <p>
          {text.deposit}: {formatMoney(car.deposit_minor, car.currency)}. {text.insurance}:{" "}
          {insuranceText(car)}.
        </p>
        <p>
          {car.agency_name}, {car.branch_name}, {car.city}
          {distanceKm !== undefined && ` (${text.away(distanceKm)})`}. {text.noRating}.
        </p>
        <div className="flex flex-wrap items-center gap-4">{children}</div>
      </div>
    </li>
  );
}
