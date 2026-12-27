import "server-only";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export async function getMembership() {
  const user = await requireRole("agency");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("agency_members")
    .select("role, agencies(*)")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw error;

  return {
    user,
    supabase,
    membership: data && {
      agency: data.agencies,
      isOwner: data.role === "owner",
      suspended: data.agencies.status === "suspended",
    },
  };
}

// For pages that only make sense once an agency exists.
export async function requireAgency() {
  const { membership, ...rest } = await getMembership();
  if (!membership) redirect("/agency");
  return { ...rest, ...membership };
}
