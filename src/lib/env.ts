// NEXT_PUBLIC_ variables must be referenced by their full name so Next can inline them.
function required(value: string | undefined, name: string): string {
  if (!value) throw new Error(`${name} is not set. See .env.example.`);
  return value;
}

export function supabaseEnv() {
  return {
    url: required(process.env.NEXT_PUBLIC_SUPABASE_URL, "NEXT_PUBLIC_SUPABASE_URL"),
    key: required(
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    ),
  };
}
