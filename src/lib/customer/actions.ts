"use server";

import { refresh } from "next/cache";
import { requireRole } from "@/lib/auth/session";
import { errorText, text, type ActionState } from "@/lib/form";
import { createClient } from "@/lib/supabase/server";

export async function saveFavorite(_s: ActionState, form: FormData): Promise<ActionState> {
  await requireRole("customer");
  const supabase = await createClient();
  const { error } = await supabase.from("favorites").insert({ car_id: text(form, "carId") });
  // Already saved, for example in another tab, is what was asked for.
  if (error && error.code !== "23505") return { error: errorText(error) };
  refresh();
  return {};
}

export async function removeFavorite(_s: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireRole("customer");
  const supabase = await createClient();
  const { error } = await supabase
    .from("favorites")
    .delete()
    .eq("user_id", user.id)
    .eq("car_id", text(form, "carId"));
  if (error) return { error: errorText(error) };
  refresh();
  return {};
}
