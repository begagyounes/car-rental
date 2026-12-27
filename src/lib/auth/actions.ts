"use server";

import { redirect } from "next/navigation";
import { en } from "@/content/en";
import { createClient } from "@/lib/supabase/server";
import { homeFor } from "./roles";
import { getCurrentUser } from "./session";
import { signUpProblem } from "./sign-up-problem";
import { parseEmail, parsePassword, parseSignIn, parseSignUp } from "./validation";

export type FormState = {
  error?: string;
  message?: string;
  // Adds sign-in and password reset links under the error.
  accountExists?: boolean;
  // Returned so the form keeps what was typed. Passwords are never sent back.
  values?: Record<string, string>;
};

function keep(form: FormData, ...names: string[]): Record<string, string> {
  return Object.fromEntries(names.map((name) => [name, String(form.get(name) ?? "")]));
}

export async function signUp(_state: FormState, form: FormData): Promise<FormState> {
  const values = keep(form, "fullName", "email", "role");
  const input = parseSignUp(form);
  if (!input.ok) return { error: input.error, values };

  const { email, password, fullName, role } = input.value;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName, role } },
  });

  const problem = signUpProblem(data.user, error);
  // An existing account is an expected outcome, not a fault to log.
  if (problem === "generic") console.error("Sign-up failed:", error?.code);
  if (problem) {
    return { error: en.errors[problem], accountExists: problem === "accountExists", values };
  }

  return { message: en.signUp.checkEmail };
}

export async function signIn(_state: FormState, form: FormData): Promise<FormState> {
  const values = keep(form, "email");
  const input = parseSignIn(form);
  if (!input.ok) return { error: input.error, values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(input.value);
  if (error) {
    const known = error.code === "invalid_credentials" || error.code === "email_not_confirmed";
    if (!known) console.error("Sign-in failed:", error.code);
    return { error: known ? en.errors.credentials : en.errors.generic, values };
  }

  const user = await getCurrentUser();
  redirect(user ? homeFor(user.role) : "/sign-in");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/sign-in");
}

export async function requestPasswordReset(_state: FormState, form: FormData): Promise<FormState> {
  const email = parseEmail(form);
  if (!email.ok) return { error: email.error, values: keep(form, "email") };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email.value);
  // Failures are logged, not shown, so accounts cannot be discovered.
  if (error) console.error("Password reset request failed:", error.code);
  return { message: en.forgot.sent };
}

export async function updatePassword(_state: FormState, form: FormData): Promise<FormState> {
  const password = parsePassword(form);
  if (!password.ok) return { error: password.error };

  const user = await getCurrentUser();
  if (!user) redirect("/forgot-password");

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: password.value });
  if (error) {
    console.error("Password update failed:", error.code);
    if (error.code === "reauthentication_needed") return { error: en.errors.link };
    const rejected = error.code === "weak_password" || error.code === "same_password";
    return { error: rejected ? en.errors.password : en.errors.generic };
  }

  await supabase.auth.signOut({ scope: "others" });
  redirect(homeFor(user.role));
}
