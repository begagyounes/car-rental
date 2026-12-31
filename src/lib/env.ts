// NEXT_PUBLIC_ variables must be referenced by their full name so Next can inline them.
function required(value: string | undefined, name: string): string {
  if (!value) throw new Error(`${name} is not set. See .env.example.`);
  return value;
}

// A free map that needs no account. Any MapLibre style address can replace it.
export const mapStyleUrl =
  process.env.NEXT_PUBLIC_MAP_STYLE_URL || "https://tiles.openfreemap.org/styles/liberty";

export function supabaseEnv() {
  return {
    url: required(process.env.NEXT_PUBLIC_SUPABASE_URL, "NEXT_PUBLIC_SUPABASE_URL"),
    key: required(
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    ),
  };
}
