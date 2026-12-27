import { afterAll, describe, expect, it } from "vitest";
import { deleteRejectedDocuments } from "../../scripts/retention.mjs";
import { change, upload, world } from "../fixtures";
import { service } from "../helpers";

const w = world();
afterAll(w.cleanUp);

async function applicant(status: "rejected" | "pending", rejectedDaysAgo: number) {
  const agency = await w.agency();
  const doc = await upload(agency.owner.client, agency.id, "business_registration", null);
  await change(service.from("agencies").update({ status }).eq("id", agency.id));
  if (status === "rejected") {
    const rejected_at = new Date(Date.now() - rejectedDaysAgo * 86_400_000).toISOString();
    await change(service.from("agencies").update({ rejected_at }).eq("id", agency.id));
  }
  return { ...agency, path: doc.path };
}

async function kept(agency: { id: string; path: string }) {
  const file = await service.storage.from("documents").download(agency.path);
  const rows = await service.from("documents").select("id").eq("agency_id", agency.id);
  return { file: file.error === null, rows: rows.data!.length };
}

describe("document retention", () => {
  it("deletes only files of applicants rejected more than 90 days ago", async () => {
    const old = await applicant("rejected", 91);
    const recent = await applicant("rejected", 89);
    const waiting = await applicant("pending", 0);

    await deleteRejectedDocuments(service);

    expect(await kept(old)).toEqual({ file: false, rows: 0 });
    expect(await kept(recent)).toEqual({ file: true, rows: 1 });
    expect(await kept(waiting)).toEqual({ file: true, rows: 1 });
  });
});
