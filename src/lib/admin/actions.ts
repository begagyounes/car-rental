"use server";

import { refresh } from "next/cache";
import { en } from "@/content/en";
import { requireRole } from "@/lib/auth/session";
import { errorText, text, type ActionState } from "@/lib/form";
import { Constants } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

async function adminClient() {
  await requireRole("admin");
  return createClient();
}

function done(error: { code?: string; message?: string } | null): ActionState {
  if (error) return { error: errorText(error) };
  refresh();
  return { message: en.saved };
}

// The pressed button's value is the decision.
export async function reviewDocument(_s: ActionState, form: FormData): Promise<ActionState> {
  const supabase = await adminClient();
  const { error } = await supabase.rpc("review_document", {
    target: text(form, "documentId"),
    approve: text(form, "decision") === "approved",
    reason: text(form, "reason"),
  });
  return done(error);
}

export async function reviewAgency(_s: ActionState, form: FormData): Promise<ActionState> {
  const supabase = await adminClient();
  const status = Constants.public.Enums.agency_status.find((s) => s === text(form, "decision"));
  if (!status) return { error: en.errors.invalid };
  const { error } = await supabase.rpc("review_agency", {
    target: text(form, "agencyId"),
    new_status: status,
    reason: text(form, "reason"),
  });
  return done(error);
}

export async function reviewCar(_s: ActionState, form: FormData): Promise<ActionState> {
  const supabase = await adminClient();
  const status = Constants.public.Enums.car_status.find((s) => s === text(form, "decision"));
  if (!status) return { error: en.errors.invalid };
  const { error } = await supabase.rpc("review_car", {
    target: text(form, "carId"),
    new_status: status,
    reason: text(form, "reason"),
  });
  return done(error);
}
