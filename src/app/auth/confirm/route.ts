import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { homeFor } from "@/lib/auth/roles";
import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

// Target of the links in confirmation and password reset emails. The
// destination is fixed by the link type and never taken from the URL.
export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type");

  if (!tokenHash || (type !== "email" && type !== "recovery")) redirect("/sign-in?error=link");

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
  if (error) redirect("/sign-in?error=link");

  if (type === "recovery") redirect("/reset-password");

  const user = await getCurrentUser();
  redirect(user ? homeFor(user.role) : "/sign-in");
}
