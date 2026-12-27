// Deletes the documents of applicants rejected more than 90 days ago.
export const RETENTION_DAYS = 90;

function check({ data, error }) {
  if (error) throw new Error(error.message);
  return data;
}

export async function deleteRejectedDocuments(supabase, now = new Date()) {
  const cutoff = new Date(now.getTime() - RETENTION_DAYS * 86_400_000).toISOString();
  const agencies = check(
    await supabase.from("agencies").select("id").eq("status", "rejected").lt("rejected_at", cutoff),
  );

  const bucket = supabase.storage.from("documents");
  let files = 0;
  for (const { id } of agencies) {
    // The folder also holds uploads that were never submitted.
    for (;;) {
      const page = check(await bucket.list(id, { limit: 100 }));
      if (page.length === 0) break;
      const removed = check(await bucket.remove(page.map((file) => `${id}/${file.name}`)));
      if (removed.length === 0) throw new Error(`Could not delete the files of agency ${id}.`);
      files += removed.length;
    }
    check(await supabase.from("documents").delete().eq("agency_id", id));
  }
  return { agencies: agencies.length, files };
}
