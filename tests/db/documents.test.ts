import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  addBranch,
  addCar,
  approveAll,
  approveDocument,
  day,
  isAvailable,
  PDF,
  setExpiry,
  upload,
  world,
  type Account,
} from "../fixtures";
import { anonClient, service } from "../helpers";

const w = world();
let admin: Account;

beforeAll(async () => {
  admin = await w.account("admin");
});
// The extra type can only go after the documents that use it.
const extra = "test_trade_licence";
afterAll(async () => {
  await w.cleanUp();
  const { error } = await service.from("document_types").delete().eq("key", extra);
  if (error) throw error;
});

// An approved agency with one approved car.
async function approved(country = "GB") {
  const agency = await w.agency(country);
  const branch = await addBranch(agency.owner.client, agency.id, country);
  const car = await addCar(agency.owner.client, agency.id, branch.id);
  await approveAll(admin.client, agency.owner.client, agency.id, car.id);
  const second = await addCar(agency.owner.client, agency.id, branch.id);
  for (const type of ["car_registration", "car_insurance"]) {
    const doc = await upload(agency.owner.client, agency.id, type, day(365), second.id);
    await approveDocument(admin.client, doc.id);
  }
  await admin.client.rpc("review_car", { target: second.id, new_status: "approved" });
  return { ...agency, branch, car, second };
}

async function pathOf(agencyId: string, type: string, carId?: string) {
  let query = service
    .from("documents")
    .select("storage_path")
    .eq("agency_id", agencyId)
    .eq("type_key", type)
    .eq("status", "approved");
  query = carId ? query.eq("car_id", carId) : query.is("car_id", null);
  return (await query.single()).data!.storage_path;
}

async function statuses(agencyId: string, type: string) {
  const { data } = await service
    .from("documents")
    .select("status")
    .eq("agency_id", agencyId)
    .eq("type_key", type)
    .order("uploaded_at");
  return data!.map((d) => d.status);
}

describe("expiry", () => {
  it.each(["car_insurance", "car_registration"])(
    "an expired %s makes only that car unavailable until a new one is approved",
    async (type) => {
      const a = await approved();
      expect(await isAvailable(a.owner.client, a.car.id)).toBe(true);

      await setExpiry(await pathOf(a.id, type, a.car.id), day(-1));
      expect(await isAvailable(a.owner.client, a.car.id)).toBe(false);
      expect(await isAvailable(a.owner.client, a.second.id)).toBe(true);

      const renewal = await upload(a.owner.client, a.id, type, day(300), a.car.id);
      expect(await isAvailable(a.owner.client, a.car.id)).toBe(false);
      await approveDocument(admin.client, renewal.id);
      expect(await isAvailable(a.owner.client, a.car.id)).toBe(true);
    },
  );

  it("expired agency insurance makes every car unavailable until renewed", async () => {
    const a = await approved();
    await setExpiry(await pathOf(a.id, "agency_insurance"), day(-1));
    expect(await isAvailable(a.owner.client, a.car.id)).toBe(false);
    expect(await isAvailable(a.owner.client, a.second.id)).toBe(false);

    const renewal = await upload(a.owner.client, a.id, "agency_insurance");
    await approveDocument(admin.client, renewal.id);
    expect(await isAvailable(a.owner.client, a.car.id)).toBe(true);
    expect(await isAvailable(a.owner.client, a.second.id)).toBe(true);
  });

  it("is valid through the expiry date and not for later periods", async () => {
    const a = await approved();
    await setExpiry(await pathOf(a.id, "agency_insurance"), day(10));
    expect(await isAvailable(a.owner.client, a.car.id, day(9), day(10))).toBe(true);
    expect(await isAvailable(a.owner.client, a.car.id, day(10), day(11))).toBe(false);
  });

  it("refuses an expiry date that is missing or past", async () => {
    const a = await w.agency();
    await expect(upload(a.owner.client, a.id, "agency_insurance", null)).rejects.toMatchObject({
      message: "bad_expiry",
    });
    await expect(upload(a.owner.client, a.id, "agency_insurance", day(-1))).rejects.toMatchObject({
      message: "bad_expiry",
    });
  });

  it("cannot approve a document that expired while waiting", async () => {
    const a = await w.agency();
    const doc = await upload(a.owner.client, a.id, "agency_insurance", day(0));
    await setExpiry(doc.path, day(-1));
    const { error } = await admin.client.rpc("review_document", { target: doc.id, approve: true });
    expect(error?.message).toBe("bad_expiry");
  });
});

describe("warnings", () => {
  async function alerts(client: Account["client"], agencyId: string) {
    const { data, error } = await client.rpc("document_alerts", { target: agencyId });
    if (error) throw error;
    return data.map((a) => ({ type: a.type_key, state: a.state, renewal: a.renewal_pending }));
  }

  it("warns 30 days ahead, then reports expiry", async () => {
    const a = await approved();
    const path = await pathOf(a.id, "agency_insurance");

    await setExpiry(path, day(31));
    expect(await alerts(a.staff.client, a.id)).toEqual([]);

    await setExpiry(path, day(30));
    expect(await alerts(a.staff.client, a.id)).toEqual([
      { type: "agency_insurance", state: "expiring", renewal: false },
    ]);

    await upload(a.owner.client, a.id, "agency_insurance");
    expect((await alerts(a.owner.client, a.id))[0]).toMatchObject({ renewal: true });

    await setExpiry(path, day(-1));
    expect((await alerts(a.owner.client, a.id))[0]).toMatchObject({ state: "expired" });
  });

  it("shows nothing to another agency", async () => {
    const [a, b] = [await w.agency(), await w.agency()];
    expect((await alerts(a.owner.client, a.id)).length).toBeGreaterThan(0);
    expect(await alerts(b.owner.client, a.id)).toEqual([]);
  });
});

describe("replacing an approved document", () => {
  it("sends the new file for review and keeps the old one in force meanwhile", async () => {
    const a = await approved();
    const renewal = await upload(a.owner.client, a.id, "agency_insurance");
    expect(await statuses(a.id, "agency_insurance")).toEqual(["approved", "pending"]);
    expect(await isAvailable(a.owner.client, a.car.id)).toBe(true);

    await approveDocument(admin.client, renewal.id);
    expect(await statuses(a.id, "agency_insurance")).toEqual(["superseded", "approved"]);
  });

  it("leaves the approved one alone when the new one is rejected", async () => {
    const a = await approved();
    const renewal = await upload(a.owner.client, a.id, "agency_insurance");
    const { error } = await admin.client.rpc("review_document", {
      target: renewal.id,
      approve: false,
      reason: "Unreadable",
    });
    expect(error).toBeNull();
    expect(await statuses(a.id, "agency_insurance")).toEqual(["approved", "rejected"]);
  });

  it("does not let anyone change an approved file or record", async () => {
    const a = await approved();
    const path = await pathOf(a.id, "agency_insurance");
    const bucket = () => a.owner.client.storage.from("documents");

    expect((await bucket().upload(path, PDF, { upsert: true })).error).not.toBeNull();
    expect((await bucket().update(path, PDF)).error).not.toBeNull();
    await bucket().remove([path]);
    expect((await service.storage.from("documents").download(path)).error).toBeNull();

    for (const client of [a.owner.client, admin.client]) {
      const { error } = await client
        .from("documents")
        .update({ expires_on: day(999) })
        .eq("storage_path", path);
      expect(error?.code).toBe("42501");
    }
  });
});

describe("required documents per country", () => {
  const country = "ZZ";

  it("uses a country's own list, and the default elsewhere", async () => {
    const added = await admin.client
      .from("document_types")
      .insert({ key: extra, subject: "agency", has_expiry: false });
    expect(added.error).toBeNull();
    await admin.client.from("document_requirements").insert({ country_code: country, type_key: extra });

    const [local, other] = [await w.agency(country), await w.agency("GB")];
    const needed = async (a: { id: string; owner: Account }) => {
      const { data } = await a.owner.client.rpc("document_alerts", { target: a.id });
      return data!.map((d) => d.type_key).sort();
    };
    expect(await needed(local)).toEqual([extra]);
    expect(await needed(other)).toEqual(["agency_insurance", "business_registration"]);

    const early = await local.owner.client.rpc("submit_agency", { target: local.id });
    expect(early.error?.message).toBe("missing_documents");
    await upload(local.owner.client, local.id, extra, null);
    expect((await local.owner.client.rpc("submit_agency", { target: local.id })).error).toBeNull();
  });

  it("can only be configured by an admin", async () => {
    const a = await w.agency();
    const insert = await a.owner.client
      .from("document_requirements")
      .insert({ country_code: "GB", type_key: "business_registration" });
    expect(insert.error?.code).toBe("42501");
    await a.owner.client.from("document_requirements").delete().eq("country_code", "*");
    const { count } = await service
      .from("document_requirements")
      .select("*", { count: "exact", head: true })
      .eq("country_code", "*");
    expect(count).toBe(4);
  });
});

describe("document privacy", () => {
  it("is limited to the agency's own members", async () => {
    const [a, b] = [await w.agency(), await w.agency()];
    const doc = await upload(a.owner.client, a.id, "business_registration", null);

    expect((await a.staff.client.storage.from("documents").download(doc.path)).error).toBeNull();
    for (const client of [b.owner.client, anonClient()]) {
      expect((await client.storage.from("documents").download(doc.path)).error).not.toBeNull();
    }
    expect((await b.owner.client.from("documents").select().eq("agency_id", a.id)).data).toEqual([]);
  });

  it("only lets the owner upload, and only into their own agency", async () => {
    const [a, b] = [await w.agency(), await w.agency()];
    for (const client of [a.staff.client, b.owner.client]) {
      const stored = await client.storage
        .from("documents")
        .upload(`${a.id}/${randomUUID()}.pdf`, PDF);
      expect(stored.error).not.toBeNull();
    }
    // A file from one agency cannot be attached to another's record.
    const doc = await upload(a.owner.client, a.id, "business_registration", null);
    const { error } = await b.owner.client.rpc("submit_document", {
      target: b.id,
      target_car: null!,
      doc_type: "business_registration",
      path: doc.path,
      original_name: "x.pdf",
      expiry: null!,
    });
    expect(error?.code).toBe("42501");
  });

  it("logs every admin view, and allows no view without one", async () => {
    const a = await w.agency();
    const doc = await upload(a.owner.client, a.id, "business_registration", null);
    const files = admin.client.storage.from("documents");

    expect((await files.download(doc.path)).error).not.toBeNull();
    const opened = await admin.client.rpc("open_document", { target: doc.id });
    expect(opened.data).toBe(doc.path);
    expect((await files.createSignedUrl(doc.path, 60)).error).toBeNull();

    const log = await admin.client
      .from("document_access_log")
      .select("admin_id")
      .eq("document_id", doc.id);
    expect(log.data).toEqual([{ admin_id: admin.id }]);
    const own = await a.owner.client.from("document_access_log").select();
    expect(own.data).toEqual([]);
    const refused = await a.owner.client.rpc("open_document", { target: doc.id });
    expect(refused.error?.code).toBe("42501");
  });
});
