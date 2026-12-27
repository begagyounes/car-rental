// Creates an admin account. Run with:
//   npm run create-admin   (reads ADMIN_EMAIL and ADMIN_PASSWORD)
// Uses the secret key, so run it only from a trusted machine.
import { createClient } from "@supabase/supabase-js";

function env(name) {
  const value = process.env[name];
  if (!value) {
    console.error(`${name} is not set.`);
    process.exit(1);
  }
  return value;
}

const email = env("ADMIN_EMAIL");
const password = env("ADMIN_PASSWORD");
if (password.length < 12) {
  console.error("Use an admin password of at least 12 characters.");
  process.exit(1);
}

const supabase = createClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SECRET_KEY"), {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { data, error } = await supabase.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
});
if (error) {
  console.error(`Could not create the account: ${error.message}`);
  process.exit(1);
}

const { error: roleError } = await supabase
  .from("profiles")
  .update({ role: "admin" })
  .eq("id", data.user.id)
  .select()
  .single();
if (roleError) {
  await supabase.auth.admin.deleteUser(data.user.id);
  console.error(`Could not set the admin role: ${roleError.message}`);
  process.exit(1);
}

console.log("Admin account created.");
