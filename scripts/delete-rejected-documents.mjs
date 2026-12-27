// Run with: npm run cleanup-documents
// Uses the secret key, so run it only from a trusted machine.
import { createClient } from "@supabase/supabase-js";
import { deleteRejectedDocuments } from "./retention.mjs";

const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
if (!url || !key) {
  console.error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set.");
  process.exit(1);
}

const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const { agencies, files } = await deleteRejectedDocuments(supabase);
console.log(`Deleted ${files} files from ${agencies} rejected applications.`);
