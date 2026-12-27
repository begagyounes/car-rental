import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/database.types";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. See .env.example.`);
  return value;
}

const url = env("NEXT_PUBLIC_SUPABASE_URL");

// Tests create and delete accounts, so they must never reach a hosted project.
if (!["localhost", "127.0.0.1"].includes(new URL(url).hostname)) {
  throw new Error("Tests only run against a local Supabase.");
}

export type Db = SupabaseClient<Database>;

const options = { auth: { persistSession: false, autoRefreshToken: false } };

export const service: Db = createClient<Database>(url, env("SUPABASE_SECRET_KEY"), options);

export function anonClient(): Db {
  return createClient<Database>(url, env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), options);
}

export const PASSWORD = "Test-passw0rd";

export function newEmail() {
  return `test-${randomUUID()}@example.test`;
}

export async function createUser(metadata: Record<string, string> = {}) {
  const email = newEmail();
  const { data, error } = await service.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: metadata,
  });
  if (error) throw error;
  return { id: data.user.id, email };
}

export async function makeAdmin(id: string) {
  const { error } = await service.from("profiles").update({ role: "admin" }).eq("id", id);
  if (error) throw error;
}

export async function signedIn(email: string): Promise<Db> {
  const client = anonClient();
  const { error } = await client.auth.signInWithPassword({ email, password: PASSWORD });
  if (error) throw error;
  return client;
}

export async function createAgency(name: string) {
  const { data, error } = await service.from("agencies").insert({ name }).select().single();
  if (error) throw error;
  return data;
}

export async function addMember(agencyId: string, userId: string, role: "owner" | "staff") {
  const { error } = await service
    .from("agency_members")
    .insert({ agency_id: agencyId, user_id: userId, role });
  if (error) throw error;
}
