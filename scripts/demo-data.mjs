// Fills the local database with approved agencies, cars and prices to search.
//   npm run demo-data               add it, or replace it if already there
//   npm run demo-data -- --remove   delete it
// Every demo row has a fixed id, and only those rows are ever deleted.
import { createClient } from "@supabase/supabase-js";
import { isLocal } from "./local-only.mjs";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const key = process.env.SUPABASE_SECRET_KEY;
if (!isLocal(url)) {
  console.error("Demo data only goes into a local Supabase. Nothing was changed.");
  process.exit(1);
}
if (!key) {
  console.error("SUPABASE_SECRET_KEY is not set.");
  process.exit(1);
}

const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

// Only ever valid on this computer.
const PASSWORD = "Demo-passw0rd";
const id = (kind, n) => `de000000-000${kind}-4000-8000-${String(n).padStart(12, "0")}`;
const day = (offset) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

async function run(query) {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data;
}

const users = [
  { id: id(1, 1), email: "demo-customer@example.test", role: "customer", name: "Demo Customer" },
  { id: id(1, 2), email: "demo-agency@example.test", role: "agency", name: "Demo Owner" },
];

const agencies = ["Demo Harbour Cars", "Demo City Wheels", "Demo Riverside Rentals", "Demo Sakura Drive"];

// Price level is in the currency's smallest unit, relative to a small car.
const branches = [
  { agency: 0, name: "Waterloo", address: "10 Demo Street", city: "London", country: "GB", at: [51.5033, -0.1136], zone: "Europe/London", currency: "GBP", level: 3200 },
  { agency: 0, name: "Heathrow", address: "20 Demo Road", city: "London", country: "GB", at: [51.47, -0.4543], zone: "Europe/London", currency: "GBP", level: 2900 },
  { agency: 1, name: "King's Cross", address: "30 Demo Lane", city: "London", country: "GB", at: [51.5308, -0.1238], zone: "Europe/London", currency: "GBP", level: 3500 },
  { agency: 1, name: "Piccadilly", address: "40 Demo Street", city: "Manchester", country: "GB", at: [53.4774, -2.2309], zone: "Europe/London", currency: "GBP", level: 2600 },
  { agency: 2, name: "Gare de Lyon", address: "50 Demo Avenue", city: "Paris", country: "FR", at: [48.8443, 2.3743], zone: "Europe/Paris", currency: "EUR", level: 3900 },
  { agency: 2, name: "Montparnasse", address: "60 Demo Avenue", city: "Paris", country: "FR", at: [48.8412, 2.3203], zone: "Europe/Paris", currency: "EUR", level: 3600 },
  { agency: 3, name: "Shinjuku", address: "70 Demo Street", city: "Tokyo", country: "JP", at: [35.6896, 139.7006], zone: "Asia/Tokyo", currency: "JPY", level: 5200 },
];

const models = [
  ["Toyota", "Yaris", "economy", "manual", "petrol", 5, 1],
  ["Volkswagen", "Golf", "compact", "manual", "diesel", 5, 1.3],
  ["Toyota", "Corolla", "sedan", "automatic", "hybrid", 5, 1.5],
  ["Nissan", "Qashqai", "suv", "automatic", "petrol", 5, 1.9],
  ["Ford", "Transit", "van", "manual", "diesel", 9, 2.4],
  ["Tesla", "Model 3", "luxury", "automatic", "electric", 5, 3.1],
];

async function remove() {
  // Cars go first: a branch cannot be removed while it still has cars.
  const agencyIds = agencies.map((_, n) => id(2, n + 1));
  await run(db.from("cars").delete().in("agency_id", agencyIds));
  await run(db.from("agencies").delete().in("id", agencyIds));
  for (const user of users) {
    const { error } = await db.auth.admin.deleteUser(user.id);
    if (error && error.status !== 404) throw new Error(error.message);
  }
}

async function add() {
  for (const user of users) {
    await run(
      db.auth.admin.createUser({
        id: user.id,
        email: user.email,
        password: PASSWORD,
        email_confirm: true,
        user_metadata: { role: user.role, full_name: user.name },
      }),
    );
  }

  const cars = branches.flatMap((branch, b) =>
    models.map(([make, model, category, transmission, fuel, seats, factor], m) => {
      const n = b * models.length + m;
      const price = Math.round((branch.level * factor) / 100) * 100;
      return {
        id: id(4, n + 1),
        agency_id: id(2, branch.agency + 1),
        branch_id: id(3, b + 1),
        make,
        model,
        year: 2022 + ((b + m) % 5),
        category,
        transmission,
        fuel,
        seats,
        plate: `DEMO-${n + 1}`,
        daily_price_minor: price,
        deposit_minor: price * (5 + (n % 4) * 5),
        currency: branch.currency,
        card_types:
          n % 3 === 0
            ? ["visa_credit", "mastercard_credit"]
            : ["visa_credit", "visa_debit", "mastercard_credit", "mastercard_debit"],
        insurance: [null, "third_party", "collision", "comprehensive"][n % 4],
        excess_minor: n % 4 === 0 ? null : price * 10,
        status: "approved",
      };
    }),
  );

  await run(
    db.from("agencies").insert(
      agencies.map((name, n) => ({
        id: id(2, n + 1),
        name,
        registration_number: `DEMO-${n + 1}`,
        country_code: branches.find((b) => b.agency === n).country,
        contact_phone: "000 0000",
        status: "approved",
        submitted_at: new Date().toISOString(),
      })),
    ),
  );
  await run(
    db.from("agency_members").insert({ agency_id: id(2, 1), user_id: users[1].id, role: "owner" }),
  );
  await run(
    db.from("branches").insert(
      branches.map((b, n) => ({
        id: id(3, n + 1),
        agency_id: id(2, b.agency + 1),
        name: b.name,
        address: b.address,
        city: b.city,
        country_code: b.country,
        latitude: b.at[0],
        longitude: b.at[1],
        timezone: b.zone,
        phone: "000 0000",
        currency: b.currency,
      })),
    ),
  );
  await run(db.from("cars").insert(cars));

  // Approved documents without a stored file: enough for listing, not to open.
  const document = (agency_id, car_id, type_key, dated) => ({
    agency_id,
    car_id,
    type_key,
    storage_path: `${agency_id}/demo-${car_id ?? "agency"}-${type_key}.pdf`,
    file_name: "demo.pdf",
    expires_on: dated ? day(720) : null,
    status: "approved",
    reviewed_at: new Date().toISOString(),
  });
  await run(
    db.from("documents").insert([
      ...agencies.flatMap((_, n) => [
        document(id(2, n + 1), null, "business_registration", false),
        document(id(2, n + 1), null, "agency_insurance", true),
      ]),
      ...cars.flatMap((car) => [
        document(car.agency_id, car.id, "car_registration", true),
        document(car.agency_id, car.id, "car_insurance", true),
      ]),
    ]),
  );

  // Repeating cheap and expensive weeks, so the price calendar has something to show.
  await run(
    db.from("car_prices").insert(
      cars.flatMap((car, n) =>
        [0, 1, 2, 3, 4, 5].flatMap((round) => {
          const start = round * 28 + (n % 7);
          const priced = (from, factor) => ({
            agency_id: car.agency_id,
            car_id: car.id,
            first_day: day(from),
            last_day: day(from + 4),
            daily_price_minor: Math.round((car.daily_price_minor * factor) / 100) * 100,
            currency: car.currency,
          });
          return [priced(start + 6, 0.8), priced(start + 18, 1.35)];
        }),
      ),
    ),
  );

  // Every third car is taken for a few days.
  for (const [n, car] of cars.entries()) {
    if (n % 3 !== 0) continue;
    await run(
      db.rpc("block_car", {
        target_car: car.id,
        first_day: day(3 + (n % 10)),
        last_day: day(6 + (n % 10)),
        note: "Demo booking",
      }),
    );
  }
  return cars.length;
}

try {
  await remove();
  if (process.argv.includes("--remove")) {
    console.log("Demo data removed.");
  } else {
    const count = await add();
    console.log(`Added ${agencies.length} agencies and ${count} cars in London, Manchester, Paris and Tokyo.`);
    console.log("Search at http://localhost:3000/search");
    console.log(`Accounts: ${users.map((user) => user.email).join(", ")}. Password: ${PASSWORD}`);
  }
} catch (error) {
  console.error(`Failed: ${error.message}`);
  process.exit(1);
}
