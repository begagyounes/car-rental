import type { Database } from "@/lib/supabase/database.types";

export type Role = Database["public"]["Enums"]["user_role"];

export function homeFor(role: Role): `/${Role}` {
  return `/${role}`;
}

const signedInPaths = ["/customer", "/agency", "/admin", "/reset-password", "/documents"];

export function requiresSignIn(pathname: string): boolean {
  return signedInPaths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}
