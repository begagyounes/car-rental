export type SignUpProblem = "password" | "generic";

export function signUpProblem(error: { code?: string } | null): SignUpProblem | null {
  // An existing account must look exactly like a new one. Supabase hides it when
  // configured as in supabase/config.jsonc; this covers a project that is not.
  if (!error || error.code === "user_already_exists") return null;
  return error.code === "weak_password" ? "password" : "generic";
}
