import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  addBranch,
  addCar,
  approveAll,
  branchValues,
  change,
  day,
  newCar,
  setExpiry,
  world,
  type Account,
} from "../fixtures";
import { anonClient, service, type Db } from "../helpers";

const w = world();
const visitor = anonClient();
let admin: Account;

beforeAll(async () => {
  admin = await w.account("admin");
});
afterAll(w.cleanUp);

// Each test searches its own empty patch of ocean, so other data cannot match.
function somewhere() {
  return { latitude: -40 - Math.random() * 20, longitude: -100 - Math.random() * 30 };
}

async function listedCar() {
  const a = await w.agency();
  const place = somewhere();
  const branch = await addBranch(a.owner.client, a.id);
  await change(service.from("branches").update(place).eq("id", branch.id));
  const car = await addCar(a.owner.client, a.id, branch.id);
  await approveAll(admin.client, a.owner.client, a.id, car.id);
  return { ...a, place, branch, car };
}
type Listed = Awaited<ReturnType<typeof listedCar>>;

function near(a: Listed) {
  return { lat: a.place.latitude, lng: a.place.longitude, radius_km: 5 };
}

async function search(
  a: Listed,
  extra: Record<string, unknown> = {},
  client: Db = visitor,
) {
  const { data, error } = await client.rpc("search_cars", {
    ...near(a),
    pickup: day(10),
    dropoff: day(13),
    wanted_currency: "GBP",
    ...extra,
  });
  if (error) throw error;
  return data;
}

async function details(a: Listed, pickup = day(10), dropoff = day(13)) {
  const { data, error } = await visitor.rpc("car_listings", { ids: [a.car.id], pickup, dropoff });
  if (error) throw error;
  return data;
}

describe("who sees what", () => {
  it("shows a listed car to visitors, without private details", async () => {
    const a = await listedCar();
    expect((await search(a)).map((row) => row.car_id)).toEqual([a.car.id]);

    const [row] = await details(a);
    expect(row).toMatchObject({ is_free: true, days: 3, total_minor: 13500, currency: "GBP" });
    const seen = JSON.stringify(row);
    const agency = await service.from("agencies").select().eq("id", a.id).single();
    for (const secret of [a.car.plate, a.branch.phone, a.id, agency.data!.registration_number]) {
      if (secret) expect(seen).not.toContain(secret);
    }
    expect(Object.keys(row)).not.toContain("plate");
  });

  it("does not open the tables to visitors, customers or other agencies", async () => {
    const a = await listedCar();
    const customer = await w.account("customer");
    const other = await w.agency();
    for (const table of ["cars", "branches", "agencies", "car_prices", "car_blocks"] as const) {
      expect((await visitor.from(table).select()).error?.code).toBe("42501");
      for (const client of [customer.client, other.owner.client]) {
        const key = table === "agencies" ? "id" : "agency_id";
        const { data } = await client.from(table).select("id").eq(key as "id", a.id);
        expect(data).toEqual([]);
      }
    }
    expect((await visitor.from("favorites").select()).error?.code).toBe("42501");
  });

  it("hides cars whose agency, car or documents are not in order", async () => {
    const a = await listedCar();
    const gone = async () => {
      expect(await search(a)).toEqual([]);
      expect(await details(a)).toEqual([]);
      const month = `${day(40).slice(0, 7)}-01`;
      const { data } = await visitor.rpc("car_price_calendar", {
        target_car: a.car.id,
        month_start: month,
      });
      expect(data).toEqual([]);
    };
    const agency = (status: "approved" | "suspended" | "pending") =>
      change(service.from("agencies").update({ status }).eq("id", a.id));
    const car = (status: "approved" | "suspended" | "pending") =>
      change(service.from("cars").update({ status }).eq("id", a.car.id));

    await agency("suspended");
    await gone();
    await agency("approved");
    await car("pending");
    await gone();
    await car("approved");
    expect(await search(a)).toHaveLength(1);

    const document = await service
      .from("documents")
      .select("storage_path")
      .eq("car_id", a.car.id)
      .eq("type_key", "car_insurance")
      .single();
    // Valid today, but not until the end of the rental.
    await setExpiry(document.data!.storage_path, day(11));
    expect(await search(a)).toEqual([]);
    expect((await details(a))[0].is_free).toBe(false);
    await setExpiry(document.data!.storage_path, day(-1));
    await gone();
  });

  it("shows photos to visitors only while the car is listed", async () => {
    const a = await listedCar();
    const path = `${a.id}/${crypto.randomUUID()}.png`;
    const image = new Blob(["png"], { type: "image/png" });
    await change(a.owner.client.storage.from("car-photos").upload(path, image));
    const stray = `${a.id}/${crypto.randomUUID()}.png`;
    await change(a.owner.client.storage.from("car-photos").upload(stray, image));
    await change(
      a.owner.client
        .from("car_photos")
        .insert({ agency_id: a.id, car_id: a.car.id, storage_path: path }),
    );
    const read = (name: string) => visitor.storage.from("car-photos").createSignedUrl(name, 60);
    expect((await read(path)).error).toBeNull();
    expect((await read(stray)).error).not.toBeNull();
    const document = await service.from("documents").select("storage_path").eq("agency_id", a.id);
    const refused = await visitor.storage
      .from("documents")
      .createSignedUrl(document.data![0].storage_path, 60);
    expect(refused.error).not.toBeNull();

    await change(service.from("cars").update({ status: "suspended" }).eq("id", a.car.id));
    expect((await read(path)).error).not.toBeNull();
    await service.storage.from("car-photos").remove([path, stray]);
  });
});

describe("search", () => {
  it("filters by distance, currency and every car detail", async () => {
    const a = await listedCar();
    expect(await search(a, { lat: a.place.latitude + 1 })).toEqual([]);
    const [far] = await search(a, { lat: a.place.latitude + 0.1, radius_km: 20 });
    expect(far.distance_km).toBeCloseTo(11.1, 0);
    expect(await search(a, { wanted_currency: "EUR" })).toEqual([]);
    const found = await visitor.rpc("search_currencies", near(a));
    expect(found.data).toEqual([{ currency: "GBP" }]);

    const matching = {
      categories: ["compact", "suv"],
      transmission: "manual",
      fuel: "petrol",
      min_seats: 5,
      max_deposit: 30000,
      card: "visa_credit",
    };
    expect(await search(a, { filters: matching, max_total: 13500 })).toHaveLength(1);
    for (const wrong of [
      { categories: ["suv"] },
      { transmission: "automatic" },
      { fuel: "diesel" },
      { min_seats: 6 },
      { max_deposit: 29999 },
      { card: "amex" },
    ]) {
      expect(await search(a, { filters: wrong })).toEqual([]);
    }
    expect(await search(a, { max_total: 13499 })).toEqual([]);
  });

  it("sorts by price or by distance", async () => {
    const a = await listedCar();
    const further = await a.owner.client
      .from("branches")
      .insert({
        ...branchValues(a.id),
        latitude: a.place.latitude + 0.02,
        longitude: a.place.longitude,
      })
      .select()
      .single();
    const cheap = await a.owner.client
      .from("cars")
      .insert({ ...newCar(a.id, further.data!.id), daily_price_minor: 1000 } as never)
      .select()
      .single();
    await approveAll(admin.client, a.owner.client, a.id, cheap.data!.id);
    const ids = async (sort_by: string) => (await search(a, { sort_by })).map((r) => r.car_id);
    expect(await ids("price")).toEqual([cheap.data!.id, a.car.id]);
    expect(await ids("distance")).toEqual([a.car.id, cheap.data!.id]);
  });

  it("needs the car on every day, and refuses past, reversed and very long periods", async () => {
    const a = await listedCar();
    await change(
      a.owner.client.rpc("block_car", {
        target_car: a.car.id,
        first_day: day(13),
        last_day: day(14),
      }),
    );
    expect(await search(a)).toEqual([]);
    expect(await search(a, { dropoff: day(12) })).toHaveLength(1);
    expect(await search(a, { pickup: day(-2), dropoff: day(2) })).toEqual([]);
    expect(await search(a, { pickup: day(12), dropoff: day(10) })).toEqual([]);
    expect(await search(a, { pickup: day(20), dropoff: day(111) })).toEqual([]);
    expect(await search(a, { pickup: day(20), dropoff: day(110) })).toHaveLength(1);
  });

  it("offers nearby dates of the same length", async () => {
    const a = await listedCar();
    await change(
      a.owner.client.rpc("block_car", {
        target_car: a.car.id,
        first_day: day(10),
        last_day: day(10),
      }),
    );
    const { data } = await visitor.rpc("search_nearby_dates", {
      ...near(a),
      pickup: day(10),
      dropoff: day(12),
      wanted_currency: "GBP",
    });
    // Free only when the whole rental is after the 10th, or ends before it.
    expect(data!.map((row) => [row.shift, row.cars])).toEqual([
      [-3, 1], [-2, 0], [-1, 0], [0, 0], [1, 1], [2, 1], [3, 1],
    ]);
    expect(data![0].lowest_total_minor).toBe(9000);
    expect(data![3].lowest_total_minor).toBeNull();
  });

  it("lists the city of a listed car", async () => {
    const a = await listedCar();
    const city = `City ${a.id}`;
    await change(service.from("branches").update({ city }).eq("id", a.branch.id));
    const places = async () =>
      (await visitor.rpc("search_places")).data!.filter((place) => place.city === city);
    expect(await places()).toMatchObject([{ country_code: "GB", cars: 1 }]);
    await change(service.from("cars").update({ status: "suspended" }).eq("id", a.car.id));
    expect(await places()).toEqual([]);
  });
});

describe("dated prices", () => {
  const price = (a: Listed, from: string, to: string, minor: number, client = a.owner.client) =>
    client.from("car_prices").insert({
      agency_id: a.id,
      car_id: a.car.id,
      first_day: from,
      last_day: to,
      daily_price_minor: minor,
    } as never);

  it("adds up each day's price, and charges same-day rentals one day", async () => {
    const a = await listedCar();
    await change(price(a, day(11), day(12), 6000));
    // 45 on the first day, 60 on the next two; the return day is not charged.
    expect((await search(a))[0].total_minor).toBe(16500);
    expect((await details(a))[0].total_minor).toBe(16500);
    expect((await details(a, day(12), day(12)))[0]).toMatchObject({ days: 1, total_minor: 6000 });
    const { data } = await service.from("car_prices").select("currency").eq("car_id", a.car.id);
    expect(data).toEqual([{ currency: "GBP" }]);
  });

  it("does not charge an extra day when clocks change", async () => {
    const a = await listedCar();
    const year = Number(day(0).slice(0, 4)) + 1;
    // The documents must reach the last Sunday of March next year.
    await change(
      service.from("documents").update({ expires_on: `${year}-12-31` })
        .eq("agency_id", a.id).not("expires_on", "is", null),
    );
    const [row] = await details(a, `${year}-03-20`, `${year}-04-02`);
    expect(row).toMatchObject({ days: 13, total_minor: 13 * 4500 });
  });

  it("refuses overlaps, bad dates and other agencies", async () => {
    const a = await listedCar();
    const other = await w.agency();
    expect((await price(a, day(5), day(9), 100, a.staff.client)).error).toBeNull();
    expect((await price(a, day(9), day(10), 100)).error?.code).toBe("23P01");
    expect((await price(a, day(12), day(11), 100)).error).not.toBeNull();
    expect((await price(a, day(12), day(13), 0)).error?.code).toBe("23514");
    expect((await price(a, day(12), day(13), 100, other.owner.client)).error?.code).toBe("42501");
  });

  it("shows the lowest price of each free day", async () => {
    const a = await listedCar();
    const next = new Date(`${day(0).slice(0, 7)}-01T00:00:00Z`);
    next.setUTCMonth(next.getUTCMonth() + 1);
    const month = next.toISOString().slice(0, 8);
    await change(price(a, `${month}05`, `${month}05`, 2000));
    await change(
      a.owner.client.rpc("block_car", {
        target_car: a.car.id,
        first_day: `${month}10`,
        last_day: `${month}10`,
      }),
    );
    const area = await visitor.rpc("search_price_calendar", {
      ...near(a),
      month_start: `${month}01`,
      wanted_currency: "GBP",
    });
    const one = await visitor.rpc("car_price_calendar", {
      target_car: a.car.id,
      month_start: `${month}01`,
    });
    expect(one.data).toEqual(area.data);
    expect(area.data!.length).toBeGreaterThanOrEqual(28);
    expect(area.data!.every((row) => row.day.startsWith(month))).toBe(true);
    const on = (d: string) => area.data!.find((row) => row.day === month + d)!.lowest_price_minor;
    expect([on("04"), on("05"), on("10")]).toEqual([4500, 2000, null]);
  });
});

describe("favorites", () => {
  it("are private to the customer who saved them", async () => {
    const a = await listedCar();
    const mine = await w.account("customer");
    const other = await w.account("customer");
    const save = (client: Db) => client.from("favorites").insert({ car_id: a.car.id });

    expect((await save(mine.client)).error).toBeNull();
    expect((await save(mine.client)).error?.code).toBe("23505");
    for (const client of [other.client, a.owner.client, admin.client]) {
      expect((await client.from("favorites").select().eq("car_id", a.car.id)).data).toEqual([]);
      await client.from("favorites").delete().eq("car_id", a.car.id);
    }
    expect((await mine.client.from("favorites").select()).data).toHaveLength(1);
    const forged = await other.client
      .from("favorites")
      .insert({ car_id: a.car.id, user_id: mine.id });
    expect(forged.error?.code).toBe("42501");
  });

  it("can only be saved by customers, and only for listed cars", async () => {
    const a = await listedCar();
    const customer = await w.account("customer");
    const save = (client: Db) => client.from("favorites").insert({ car_id: a.car.id });
    expect((await save(visitor)).error?.code).toBe("42501");
    expect((await save(a.owner.client)).error?.code).toBe("42501");
    await change(service.from("cars").update({ status: "suspended" }).eq("id", a.car.id));
    expect((await save(customer.client)).error?.code).toBe("42501");
  });
});
