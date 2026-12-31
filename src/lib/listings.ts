import "server-only";
import type { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

type Client = Awaited<ReturnType<typeof createClient>>;
type Row = Database["public"]["Functions"]["car_listings"]["Returns"][number];

// The generated types do not know which results can be empty.
export type Listing = Omit<Row, "insurance" | "excess_minor" | "total_minor" | "days"> & {
  insurance: Row["insurance"] | null;
  excess_minor: number | null;
  total_minor: number | null;
  days: number | null;
  photos: string[];
};

// Listed cars in the order asked for. Cars that are no longer listed are left out.
export async function getListings(
  supabase: Client,
  ids: string[],
  dates: { pickup: string; dropoff: string },
  { allPhotos = false } = {},
): Promise<Listing[]> {
  if (ids.length === 0) return [];
  const { data, error } = await supabase.rpc("car_listings", { ids, ...dates });
  if (error) throw error;

  const paths = data.flatMap((car) => (allPhotos ? car.photo_paths : car.photo_paths.slice(0, 1)));
  const signed = paths.length
    ? await supabase.storage.from("car-photos").createSignedUrls(paths, 3600)
    : null;
  // A missing photo should not hide the car.
  if (signed?.error) console.error("Photos could not be signed:", signed.error.message);
  const urls = new Map(signed?.data?.map((photo) => [photo.path, photo.signedUrl]));

  const byId = new Map(data.map((car) => [car.car_id, car]));
  return ids.flatMap((id) => {
    const car = byId.get(id);
    if (!car) return [];
    const photos = car.photo_paths.flatMap((path) => urls.get(path) || []);
    return [{ ...car, photos }];
  });
}

// Which of these cars the customer has saved. Null for everyone else.
export async function getSaved(
  supabase: Client,
  user: { role: string } | null,
  ids: string[],
): Promise<Set<string> | null> {
  if (user?.role !== "customer") return null;
  const { data, error } = await supabase.from("favorites").select("car_id").in("car_id", ids);
  if (error) throw error;
  return new Set(data.map((row) => row.car_id));
}
