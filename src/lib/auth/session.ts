import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { homeFor, type Role } from "./roles";

export const getCurrentUser = cache(async () => {
  const supabase = await createClient();
  // getUser checks the token with the auth server; a cookie alone is not trusted.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role, full_name")
    .eq("id", user.id)
    .single();
  if (error) throw error;

  return { id: user.id, role: profile.role, fullName: profile.full_name };
});

// Every protected page calls this. The database enforces access on its own too.
export async function requireRole(role: Role) {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  if (user.role !== role) redirect(homeFor(user.role));
  return user;
}
