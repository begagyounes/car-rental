"use server";

import { randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { en } from "@/content/en";
import { decimal, errorText, file, integer, text, type ActionState } from "@/lib/form";
import { parseMoney } from "@/lib/money";
import { Constants, type Database } from "@/lib/supabase/database.types";
import { requireAgency, getMembership } from "./membership";

// The agency always comes from the signed-in user's membership, never from the
// form. The database checks every write again.

type Enums = Database["public"]["Enums"];
type Outcome = { error: { code?: string; message?: string } | null; data?: unknown };

const invalid: ActionState = { error: en.errors.invalid };

function done({ error, data }: Outcome, message: string = en.saved): ActionState {
  if (error) return { error: errorText(error) };
  // Row-level security turns a refused update or delete into "no rows".
  if (Array.isArray(data) && data.length === 0) return { error: en.errors.notAllowed };
  refresh();
  return { message };
}

function oneOf<T extends string>(value: string, allowed: readonly T[]): T | null {
  return (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

export async function registerAgency(_s: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await getMembership();
  return done(
    await supabase.rpc("register_agency", {
      agency_name: text(form, "name"),
      registration: text(form, "registrationNumber"),
      country: text(form, "country").toUpperCase(),
      phone: text(form, "phone"),
    }),
  );
}

export async function updateAgency(_s: ActionState, form: FormData): Promise<ActionState> {
  const { supabase, agency } = await requireAgency();
  const name = text(form, "name");
  const registration_number = text(form, "registrationNumber");
  const contact_phone = text(form, "phone");
  if (!name || !registration_number || !contact_phone) return invalid;
  return done(
    await supabase
      .from("agencies")
      .update({ name, registration_number, contact_phone })
      .eq("id", agency.id)
      .select("id"),
  );
}

export async function submitAgency(): Promise<ActionState> {
  const { supabase, agency } = await requireAgency();
  return done(await supabase.rpc("submit_agency", { target: agency.id }), en.agency.submitted);
}

export async function uploadDocument(_s: ActionState, form: FormData): Promise<ActionState> {
  const { supabase, agency } = await requireAgency();
  const upload = file(form, "file", "document");
  if (!upload) return { error: en.errors.documentFile };
  const expiry = text(form, "expiresOn");
  // Checked before uploading, so a mistake does not leave a stray file.
  if (form.has("expiresOn") && !(expiry >= new Date().toISOString().slice(0, 10))) {
    return { error: en.errors.bad_expiry };
  }

  const path = `${agency.id}/${randomUUID()}.${upload.extension}`;
  const stored = await supabase.storage.from("documents").upload(path, upload.value);
  if (stored.error) {
    console.error("Upload failed:", stored.error.message);
    return { error: en.errors.upload };
  }
  return done(
    await supabase.rpc("submit_document", {
      target: agency.id,
      target_car: text(form, "carId") || null!,
      doc_type: text(form, "type"),
      path,
      original_name: upload.value.name || "document",
      expiry: expiry || null!,
    }),
    en.documents.uploaded,
  );
}

function branchFields(form: FormData) {
  const latitude = decimal(form, "latitude");
  const longitude = decimal(form, "longitude");
  if (latitude === null || longitude === null) return null;
  return {
    name: text(form, "name"),
    address: text(form, "address"),
    city: text(form, "city"),
    country_code: text(form, "country").toUpperCase(),
    latitude,
    longitude,
    timezone: text(form, "timezone"),
    phone: text(form, "phone"),
  };
}

export async function saveBranch(_s: ActionState, form: FormData): Promise<ActionState> {
  const { supabase, agency } = await requireAgency();
  const fields = branchFields(form);
  if (!fields) return invalid;
  const id = text(form, "branchId");
  if (id) {
    return done(await supabase.from("branches").update(fields).eq("id", id).select("id"));
  }
  const currency = text(form, "currency");
  return done(
    await supabase.from("branches").insert({ ...fields, currency, agency_id: agency.id }),
  );
}

export async function deleteBranch(_s: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireAgency();
  return done(
    await supabase.from("branches").delete().eq("id", text(form, "branchId")).select("id"),
  );
}

export async function saveCar(_s: ActionState, form: FormData): Promise<ActionState> {
  const { supabase, agency } = await requireAgency();
  const branch = await supabase
    .from("branches")
    .select("id, currency")
    .eq("id", text(form, "branchId"))
    .eq("agency_id", agency.id)
    .maybeSingle();
  if (!branch.data) return invalid;

  const { currency } = branch.data;
  const category = oneOf<Enums["car_category"]>(
    text(form, "category"),
    Constants.public.Enums.car_category,
  );
  const transmission = oneOf<Enums["transmission"]>(
    text(form, "transmission"),
    Constants.public.Enums.transmission,
  );
  const fuel = oneOf<Enums["fuel_type"]>(text(form, "fuel"), Constants.public.Enums.fuel_type);
  const year = integer(form, "year");
  const seats = integer(form, "seats");
  const price = parseMoney(text(form, "dailyPrice"), currency);
  const deposit = parseMoney(text(form, "deposit"), currency);
  const insurance = oneOf<Enums["insurance_cover"]>(
    text(form, "insurance"),
    Constants.public.Enums.insurance_cover,
  );
  const excess = text(form, "excess") ? parseMoney(text(form, "excess"), currency) : null;
  const cards = Constants.public.Enums.card_type.filter((card) =>
    form.getAll("cards").includes(card),
  );
  if (!category || !transmission || !fuel || year === null || seats === null) return invalid;
  if (price === null || deposit === null || (text(form, "excess") && excess === null)) return { error: en.errors.money };
  if (cards.length === 0) return { error: en.errors.cards };

  const fields = {
    branch_id: branch.data.id,
    make: text(form, "make"),
    model: text(form, "model"),
    year,
    category,
    transmission,
    fuel,
    seats,
    plate: text(form, "plate"),
    daily_price_minor: price,
    deposit_minor: deposit,
    card_types: cards,
    insurance,
    excess_minor: excess,
  };

  const id = text(form, "carId");
  if (id) return done(await supabase.from("cars").update(fields).eq("id", id).select("id"));

  const added = await supabase
    .from("cars")
    // The database fills in the currency from the branch.
    .insert({ ...fields, agency_id: agency.id } as Database["public"]["Tables"]["cars"]["Insert"])
    .select("id")
    .single();
  if (added.error) return { error: errorText(added.error) };
  redirect(`/agency/cars/${added.data.id}`);
}

export async function uploadPhoto(_s: ActionState, form: FormData): Promise<ActionState> {
  const { supabase, agency } = await requireAgency();
  const upload = file(form, "file", "photo");
  if (!upload) return { error: en.errors.photoFile };
  const path = `${agency.id}/${randomUUID()}.${upload.extension}`;
  const stored = await supabase.storage.from("car-photos").upload(path, upload.value);
  if (stored.error) {
    console.error("Upload failed:", stored.error.message);
    return { error: en.errors.upload };
  }
  const added = await supabase
    .from("car_photos")
    .insert({ agency_id: agency.id, car_id: text(form, "carId"), storage_path: path });
  if (added.error) await supabase.storage.from("car-photos").remove([path]);
  return done(added);
}

export async function deletePhoto(_s: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireAgency();
  const removed = await supabase
    .from("car_photos")
    .delete()
    .eq("id", text(form, "photoId"))
    .select("storage_path");
  if (removed.data?.length) {
    await supabase.storage.from("car-photos").remove([removed.data[0].storage_path]);
  }
  return done(removed);
}

export async function addPrice(_s: ActionState, form: FormData): Promise<ActionState> {
  const { supabase, agency } = await requireAgency();
  const car = await supabase
    .from("cars")
    .select("id, currency")
    .eq("id", text(form, "carId"))
    .eq("agency_id", agency.id)
    .maybeSingle();
  if (!car.data) return { error: en.errors.notAllowed };
  const first_day = text(form, "firstDay");
  const last_day = text(form, "lastDay");
  if (!first_day || !(last_day >= first_day)) return { error: en.errors.bad_dates };
  const price = parseMoney(text(form, "price"), car.data.currency);
  if (!price) return { error: en.errors.money };
  const added = await supabase.from("car_prices").insert({
    agency_id: agency.id,
    car_id: car.data.id,
    first_day,
    last_day,
    daily_price_minor: price,
    // The database fills in the currency from the car.
  } as Database["public"]["Tables"]["car_prices"]["Insert"]);
  if (added.error?.code === "23P01") return { error: en.errors.priceOverlap };
  return done(added);
}

export async function removePrice(_s: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireAgency();
  return done(
    await supabase.from("car_prices").delete().eq("id", text(form, "priceId")).select("id"),
  );
}

export async function blockDates(_s: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireAgency();
  const first = text(form, "firstDay");
  const last = text(form, "lastDay");
  if (!first || !last) return { error: en.errors.bad_dates };
  return done(
    await supabase.rpc("block_car", {
      target_car: text(form, "carId"),
      first_day: first,
      last_day: last,
      note: text(form, "reason"),
    }),
  );
}

export async function removeBlock(_s: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireAgency();
  return done(
    await supabase.from("car_blocks").delete().eq("id", text(form, "blockId")).select("id"),
  );
}

export async function inviteStaff(_s: ActionState, form: FormData): Promise<ActionState> {
  const { supabase, agency } = await requireAgency();
  const email = text(form, "email");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: en.errors.email };
  const { data, error } = await supabase.rpc("create_invitation", {
    target: agency.id,
    invitee: email,
  });
  if (error) return { error: errorText(error) };
  refresh();
  return { message: en.staff.copyLink, link: `/invite/${data}` };
}

export async function revokeInvitation(_s: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await requireAgency();
  return done(await supabase.rpc("revoke_invitation", { target: text(form, "invitationId") }));
}

export async function removeStaff(_s: ActionState, form: FormData): Promise<ActionState> {
  const { supabase, agency } = await requireAgency();
  return done(
    await supabase.rpc("remove_staff", { target: agency.id, member: text(form, "userId") }),
  );
}

export async function acceptInvitation(_s: ActionState, form: FormData): Promise<ActionState> {
  const { supabase } = await getMembership();
  const { error } = await supabase.rpc("accept_invitation", { token: text(form, "token") });
  if (error) return { error: errorText(error) };
  redirect("/agency");
}
