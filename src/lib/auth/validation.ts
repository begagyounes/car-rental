import { en } from "@/content/en";

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export type SignUpInput = {
  fullName: string;
  email: string;
  password: string;
  role: "customer" | "agency";
};

function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}

const fail = (error: string) => ({ ok: false, error }) as const;

export function parseEmail(form: FormData): Result<string> {
  const email = text(form, "email").trim();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return fail(en.errors.email);
  }
  return { ok: true, value: email };
}

// Must match the password rules in supabase/config.jsonc.
export function parsePassword(form: FormData): Result<string> {
  const password = text(form, "password");
  const bytes = new TextEncoder().encode(password).length;
  if (password.length < 8 || bytes > 72 || !/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
    return fail(en.errors.password);
  }
  return { ok: true, value: password };
}

export function parseSignUp(form: FormData): Result<SignUpInput> {
  const fullName = text(form, "fullName").trim();
  if (!fullName || fullName.length > 100) return fail(en.errors.name);

  const email = parseEmail(form);
  if (!email.ok) return email;

  const password = parsePassword(form);
  if (!password.ok) return password;

  const role = text(form, "role");
  if (role !== "customer" && role !== "agency") return fail(en.errors.accountType);

  return { ok: true, value: { fullName, email: email.value, password: password.value, role } };
}

export function parseSignIn(form: FormData): Result<{ email: string; password: string }> {
  const email = parseEmail(form);
  if (!email.ok) return email;

  // No strength rules here: only Supabase decides whether a password is right.
  const password = text(form, "password");
  if (!password) return fail(en.errors.credentials);

  return { ok: true, value: { email: email.value, password } };
}
