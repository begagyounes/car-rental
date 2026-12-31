import { Suspense } from "react";
import { customerLinks, Frame } from "@/components/area";
import { FavoriteButton } from "@/components/favorite-button";
import { CarCard } from "@/components/listing";
import { en } from "@/content/en";
import { requireRole } from "@/lib/auth/session";
import { getListings } from "@/lib/listings";
import { formatDay, parseDates } from "@/lib/search";
import { createClient } from "@/lib/supabase/server";

async function Content() {
  await requireRole("customer");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("favorites")
    .select("car_id")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;

  const ids = data.map((row) => row.car_id);
  const dates = parseDates({}, new Date().toISOString().slice(0, 10));
  const cars = new Map(
    (await getListings(supabase, ids, dates)).map((car) => [car.car_id, car]),
  );
  const saved = new Set(ids);
  return (
    <Frame title={en.favorites.title} links={customerLinks}>
      {ids.length === 0 ? (
        <p>{en.favorites.none}</p>
      ) : (
        <p>
          {formatDay(dates.pickup)} – {formatDay(dates.dropoff)}
        </p>
      )}
      <ul className="flex flex-col gap-3">
        {ids.map((id) => {
          const car = cars.get(id);
          const button = <FavoriteButton carId={id} saved={saved} signedIn />;
          return car ? (
            <CarCard key={id} car={car} dates={dates}>
              {button}
            </CarCard>
          ) : (
            <li key={id} className="flex flex-col gap-2 rounded border border-gray-300 p-3">
              <p>{en.favorites.unlisted}</p>
              {button}
            </li>
          );
        })}
      </ul>
    </Frame>
  );
}

export default function FavoritesPage() {
  return (
    <Suspense>
      <Content />
    </Suspense>
  );
}
