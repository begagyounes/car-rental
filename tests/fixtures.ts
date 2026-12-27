import { randomUUID } from "node:crypto";
import {
  addMember,
  createAgency,
  createUser,
  makeAdmin,
  service,
  signedIn,
  type Db,
} from "./helpers";

export type Account = { id: string; email: string; client: Db };

export const PDF = new Blob(["%PDF-1.4 test"], { type: "application/pdf" });

// Days from today in UTC, as YYYY-MM-DD.
export function day(offset: number): string {
  return new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
}

// Setup that fails quietly would let a test pass for the wrong reason.
export async function change(query: PromiseLike<{ error: { message: string } | null }>) {
  const { error } = await query;
  if (error) throw new Error(error.message);
}

export function world() {
  const userIds: string[] = [];
  const agencyIds: string[] = [];

  async function account(role: "customer" | "agency" | "admin" = "agency"): Promise<Account> {
    const user = await createUser({ role });
    userIds.push(user.id);
    if (role === "admin") await makeAdmin(user.id);
    return { ...user, client: await signedIn(user.email) };
  }

  // An agency with an owner and a staff member.
  async function agency(country = "GB") {
    const owner = await account();
    const staff = await account();
    const { id } = await createAgency(`Agency ${randomUUID()}`);
    agencyIds.push(id);
    await change(service.from("agencies").update({ country_code: country }).eq("id", id));
    await addMember(id, owner.id, "owner");
    await addMember(id, staff.id, "staff");
    return { id, owner, staff };
  }

  async function cleanUp() {
    // Cars go first: a branch cannot be removed while it still has cars.
    await service.from("cars").delete().in("agency_id", agencyIds);
    await service.from("agencies").delete().in("id", agencyIds);
    await Promise.all(userIds.map((id) => service.auth.admin.deleteUser(id)));
  }

  return { account, agency, cleanUp, agencyIds };
}

export function branchValues(agencyId: string, country = "GB") {
  return {
    agency_id: agencyId,
    name: "Central",
    address: "1 High Street",
    city: "London",
    country_code: country,
    latitude: 51.5,
    longitude: -0.12,
    timezone: "Europe/London",
    phone: "020 0000 0000",
    currency: "GBP",
  };
}

export function carValues(agencyId: string, branchId: string) {
  return {
    agency_id: agencyId,
    branch_id: branchId,
    make: "Make",
    model: "Model",
    year: 2024,
    category: "compact" as const,
    transmission: "manual" as const,
    fuel: "petrol" as const,
    seats: 5,
    plate: randomUUID().slice(0, 8),
    daily_price_minor: 4500,
    deposit_minor: 30000,
    // Replaced by the branch's currency in the database.
    currency: "XXX",
    card_types: ["visa_credit" as const],
  };
}

// The currency is set by the database and is not writable through the API.
export function newCar(agencyId: string, branchId: string) {
  const values = carValues(agencyId, branchId);
  delete (values as { currency?: string }).currency;
  return values;
}

export async function addBranch(client: Db, agencyId: string, country = "GB") {
  const { data, error } = await client
    .from("branches")
    .insert(branchValues(agencyId, country))
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function addCar(client: Db, agencyId: string, branchId: string) {
  const { data, error } = await client
    .from("cars")
    .insert(newCar(agencyId, branchId))
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function upload(
  client: Db,
  agencyId: string,
  type: string,
  expires: string | null = day(365),
  carId: string | null = null,
) {
  const path = `${agencyId}/${randomUUID()}.pdf`;
  const stored = await client.storage.from("documents").upload(path, PDF);
  if (stored.error) throw stored.error;
  const { data, error } = await client.rpc("submit_document", {
    target: agencyId,
    target_car: carId!,
    doc_type: type,
    path,
    original_name: "document.pdf",
    expiry: expires!,
  });
  if (error) throw error;
  return { id: data, path };
}

export async function approveDocument(admin: Db, id: string) {
  const { error } = await admin.rpc("review_document", { target: id, approve: true });
  if (error) throw error;
}

// Uploads and approves everything an agency and one car need, then approves both.
export async function approveAll(admin: Db, owner: Db, agencyId: string, carId: string) {
  const documents = [
    await upload(owner, agencyId, "business_registration", null),
    await upload(owner, agencyId, "agency_insurance"),
    await upload(owner, agencyId, "car_registration", day(365), carId),
    await upload(owner, agencyId, "car_insurance", day(365), carId),
  ];
  for (const document of documents) await approveDocument(admin, document.id);
  const agency = await admin.rpc("review_agency", { target: agencyId, new_status: "approved" });
  if (agency.error) throw agency.error;
  const car = await admin.rpc("review_car", { target: carId, new_status: "approved" });
  if (car.error) throw car.error;
}

// Moves an approved document's expiry, as time passing would.
export async function setExpiry(documentPath: string, expires: string) {
  await change(
    service.from("documents").update({ expires_on: expires }).eq("storage_path", documentPath),
  );
}

export async function isAvailable(client: Db, carId: string, from = day(1), to = day(2)) {
  const { data, error } = await client.rpc("car_is_available", {
    target_car: carId,
    from_at: `${from}T10:00:00Z`,
    to_at: `${to}T10:00:00Z`,
  });
  if (error) throw error;
  return data;
}
