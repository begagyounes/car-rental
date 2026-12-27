export type SignUpProblem = "accountExists" | "password" | "generic";

// Supabase reports an existing email in one of two ways, depending on whether
// phone confirmation is on: an error, or a stand-in user with no identities.
export function signUpProblem(
  user: { identities?: unknown[] } | null,
  error: { code?: string } | null,
): SignUpProblem | null {
  if (error?.code === "user_already_exists") return "accountExists";
  if (error?.code === "weak_password") return "password";
  if (error) return "generic";
  return user?.identities?.length === 0 ? "accountExists" : null;
}
