import { notFound, redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

// Link to this with a plain <a>: prefetching it would log a view nobody made.
export async function GET(_request: NextRequest, { params }: RouteContext<"/documents/[id]">) {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  const { id } = await params;
  const supabase = await createClient();

  let path: string | undefined;
  if (user.role === "admin") {
    // Records the view before the file can be read.
    path = (await supabase.rpc("open_document", { target: id })).data ?? undefined;
  } else {
    const found = await supabase.from("documents").select("storage_path").eq("id", id).maybeSingle();
    path = found.data?.storage_path;
  }
  if (!path) notFound();

  const signed = await supabase.storage.from("documents").createSignedUrl(path, 60);
  if (!signed.data) notFound();
  redirect(signed.data.signedUrl);
}
