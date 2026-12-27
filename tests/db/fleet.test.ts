import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  addBranch,
  addCar,
  approveAll,
  branchValues,
  day,
  isAvailable,
  newCar,
  PDF,
  upload,
  world,
  type Account,
} from "../fixtures";
import { service } from "../helpers";

const w = world();
let admin: Account;

beforeAll(async () => {
  admin = await w.account("admin");
});
afterAll(w.cleanUp);

async function fleet() {
  const agency = await w.agency();
  const branch = await addBranch(agency.owner.client, agency.id);
  const car = await addCar(agency.owner.client, agency.id, branch.id);
  return { ...agency, branch, car };
}

const carRow = async (id: string) =>
  (await service.from("cars").select().eq("id", id).single()).data!;
const agencyRow = async (id: string) =>
  (await service.from("agencies").select().eq("id", id).single()).data!;

function register(client: Account["client"]) {
  return client.rpc("register_agency", {
    agency_name: "New Rentals",
    registration: "123",
    country: "GB",
    phone: "020",
  });
}

describe("registration", () => {
  it("creates a new pending agency owned by the caller, once", async () => {
    const user = await w.account();
    const { data: id, error } = await register(user.client);
    expect(error).toBeNull();
    w.agencyIds.push(id!);
    expect((await agencyRow(id!)).status).toBe("pending");
    const members = await user.client.from("agency_members").select("role, agency_id");
    expect(members.data).toEqual([{ role: "owner", agency_id: id }]);
    expect((await register(user.client)).error?.message).toBe("already_member");
  });

  it("is not open to customers or existing staff", async () => {
    const customer = await w.account("customer");
    expect((await register(customer.client)).error?.code).toBe("42501");
    const a = await w.agency();
    expect((await register(a.staff.client)).error?.message).toBe("already_member");
  });
});

describe("verification", () => {
  it("needs documents to submit and approved documents to approve", async () => {
    const a = await w.agency();
    const submit = () => a.owner.client.rpc("submit_agency", { target: a.id });
    const approve = () =>
      admin.client.rpc("review_agency", { target: a.id, new_status: "approved" });

    expect((await submit()).error?.message).toBe("missing_documents");
    await upload(a.owner.client, a.id, "business_registration", null);
    await upload(a.owner.client, a.id, "agency_insurance");
    expect((await submit()).error).toBeNull();
    expect((await approve()).error?.message).toBe("missing_documents");
  });

  it("lets a rejected agency resubmit", async () => {
    const a = await w.agency();
    await upload(a.owner.client, a.id, "business_registration", null);
    await upload(a.owner.client, a.id, "agency_insurance");
    const rejected = await admin.client.rpc("review_agency", {
      target: a.id,
      new_status: "rejected",
      reason: "Wrong number",
    });
    expect(rejected.error).toBeNull();
    expect((await agencyRow(a.id)).rejected_at).not.toBeNull();

    expect((await a.owner.client.rpc("submit_agency", { target: a.id })).error).toBeNull();
    expect(await agencyRow(a.id)).toMatchObject({
      status: "pending",
      rejected_at: null,
      status_reason: null,
    });
  });

  it("keeps review functions to admins", async () => {
    const a = await fleet();
    const doc = await upload(a.owner.client, a.id, "business_registration", null);
    const calls = [
      a.owner.client.rpc("review_agency", { target: a.id, new_status: "approved" }),
      a.owner.client.rpc("review_car", { target: a.car.id, new_status: "approved" }),
      a.owner.client.rpc("review_document", { target: doc.id, approve: true }),
    ];
    for (const { error } of await Promise.all(calls)) expect(error?.code).toBe("42501");
  });

  it.each([
    ["legal name", { name: "Another Name" }],
    ["registration number", { registration_number: "999" }],
  ])("returns an approved agency to pending when the %s changes", async (_what, change) => {
    const a = await fleet();
    await approveAll(admin.client, a.owner.client, a.id, a.car.id);
    await a.owner.client.from("agencies").update({ contact_phone: "1" }).eq("id", a.id);
    expect((await agencyRow(a.id)).status).toBe("approved");

    const { error } = await a.owner.client.from("agencies").update(change).eq("id", a.id);
    expect(error).toBeNull();
    expect((await agencyRow(a.id)).status).toBe("pending");
    expect(await isAvailable(a.owner.client, a.car.id)).toBe(false);
  });

  it("returns a car to pending when its plate changes, but keeps a take-down", async () => {
    const a = await fleet();
    await approveAll(admin.client, a.owner.client, a.id, a.car.id);
    const rename = (plate: string) =>
      a.staff.client.from("cars").update({ plate }).eq("id", a.car.id);

    await rename("NEW 1");
    expect((await carRow(a.car.id)).status).toBe("pending");

    await admin.client.rpc("review_car", {
      target: a.car.id,
      new_status: "suspended",
      reason: "Fake listing",
    });
    await rename("NEW 2");
    expect((await carRow(a.car.id)).status).toBe("suspended");
    const { error } = await a.owner.client
      .from("cars")
      .update({ status: "approved" })
      .eq("id", a.car.id);
    expect(error?.code).toBe("42501");
  });
});

describe("roles within an agency", () => {
  it("lets staff manage cars and the calendar but not the business", async () => {
    const a = await fleet();
    const staff = a.staff.client;

    const car = await staff.from("cars").insert(newCar(a.id, a.branch.id));
    expect(car.error).toBeNull();
    const block = await staff.rpc("block_car", {
      target_car: a.car.id,
      first_day: day(1),
      last_day: day(2),
    });
    expect(block.error).toBeNull();

    const branch = await staff.from("branches").insert(branchValues(a.id));
    expect(branch.error?.code).toBe("42501");
    await staff.from("agencies").update({ name: "Staff Edit" }).eq("id", a.id);
    expect((await agencyRow(a.id)).name).not.toBe("Staff Edit");
    const invite = await staff.rpc("create_invitation", { target: a.id, invitee: "x@y.test" });
    expect(invite.error?.code).toBe("42501");
    const remove = await staff.rpc("remove_staff", { target: a.id, member: a.owner.id });
    expect(remove.error?.code).toBe("42501");
  });

  it("keeps at least one owner", async () => {
    const a = await w.agency();
    const remove = await a.owner.client.rpc("remove_staff", { target: a.id, member: a.owner.id });
    expect(remove.error?.code).toBe("42501");
    for (const query of [
      admin.client.from("agency_members").delete().eq("user_id", a.owner.id),
      admin.client.from("agency_members").update({ role: "staff" }).eq("user_id", a.owner.id),
    ]) {
      expect((await query).error?.message).toBe("last_owner");
    }
  });

  it("lets the owner remove staff, who then lose access", async () => {
    const a = await fleet();
    const { error } = await a.owner.client.rpc("remove_staff", {
      target: a.id,
      member: a.staff.id,
    });
    expect(error).toBeNull();
    expect((await a.staff.client.from("cars").select()).data).toEqual([]);
  });
});

describe("invitations", () => {
  async function invite(owner: Account, agencyId: string, email: string) {
    const { data, error } = await owner.client.rpc("create_invitation", {
      target: agencyId,
      invitee: email,
    });
    if (error) throw error;
    return data;
  }
  const accept = (user: Account, token: string) =>
    user.client.rpc("accept_invitation", { token });

  it("adds the invited account as staff, once", async () => {
    const a = await w.agency();
    const user = await w.account();
    const token = await invite(a.owner, a.id, user.email.toUpperCase());
    expect((await accept(user, token)).error).toBeNull();
    const mine = await user.client.from("agency_members").select("role").eq("user_id", user.id);
    expect(mine.data).toEqual([{ role: "staff" }]);
    expect((await accept(user, token)).error?.message).toBe("bad_invitation");
  });

  it("works only for the invited email and an agency account", async () => {
    const a = await w.agency();
    const [invited, other] = [await w.account("customer"), await w.account()];
    const token = await invite(a.owner, a.id, invited.email);
    expect((await accept(other, token)).error?.message).toBe("bad_invitation");
    expect((await accept(invited, token)).error?.message).toBe("wrong_account_type");
  });

  it("cannot be used after it expires or is revoked", async () => {
    const a = await w.agency();
    const user = await w.account();

    const expired = await invite(a.owner, a.id, user.email);
    await service
      .from("agency_invitations")
      .update({ expires_at: new Date(Date.now() - 1000).toISOString() })
      .eq("agency_id", a.id);
    expect((await accept(user, expired)).error?.message).toBe("bad_invitation");

    const revoked = await invite(a.owner, a.id, user.email);
    const rows = await a.owner.client.from("agency_invitations").select("id").is("revoked_at", null);
    await a.owner.client.rpc("revoke_invitation", { target: rows.data![0].id });
    expect((await accept(user, revoked)).error?.message).toBe("bad_invitation");
  });

  it("never exposes the token hash", async () => {
    const a = await w.agency();
    await invite(a.owner, a.id, "someone@example.test");
    const { error } = await a.owner.client.from("agency_invitations").select("token_hash");
    expect(error?.code).toBe("42501");
  });
});

describe("isolation between agencies", () => {
  it("hides and protects branches, cars, calendar and photos", async () => {
    const [a, b] = [await fleet(), await fleet()];
    await a.owner.client.rpc("block_car", {
      target_car: a.car.id,
      first_day: day(1),
      last_day: day(1),
    });
    const photo = `${a.id}/photo.pdf`;

    for (const table of ["branches", "cars", "car_blocks"] as const) {
      const { data } = await b.owner.client.from(table).select().eq("agency_id", a.id);
      expect(data).toEqual([]);
      await b.owner.client.from(table).delete().eq("agency_id", a.id);
      const left = await service.from(table).select().eq("agency_id", a.id);
      expect(left.data).toHaveLength(1);
    }
    await b.owner.client.from("cars").update({ daily_price_minor: 1 }).eq("id", a.car.id);
    expect((await carRow(a.car.id)).daily_price_minor).toBe(4500);
    const block = await b.owner.client.rpc("block_car", {
      target_car: a.car.id,
      first_day: day(5),
      last_day: day(5),
    });
    expect(block.error?.code).toBe("42501");
    const stored = await b.owner.client.storage
      .from("car-photos")
      .upload(photo, new Blob(["x"], { type: "image/png" }));
    expect(stored.error).not.toBeNull();
    expect(await isAvailable(b.owner.client, a.car.id)).toBe(false);
  });

  it("cannot mix another agency's branch or car into its own records", async () => {
    const [a, b] = [await fleet(), await fleet()];
    const car = await b.owner.client.from("cars").insert(newCar(b.id, a.branch.id));
    expect(car.error).not.toBeNull();
    const block = await b.owner.client.from("car_blocks").insert({
      agency_id: b.id,
      car_id: a.car.id,
      starts_at: `${day(1)}T00:00:00Z`,
      ends_at: `${day(2)}T00:00:00Z`,
    });
    expect(block.error?.code).toBe("23503");
    await expect(
      upload(b.owner.client, b.id, "car_insurance", day(30), a.car.id),
    ).rejects.toMatchObject({ code: "42501" });
  });
});

describe("a suspended agency", () => {
  it("can read its data but change nothing", async () => {
    const a = await fleet();
    const token = await a.owner.client.rpc("create_invitation", {
      target: a.id,
      invitee: "late@example.test",
    });
    expect(token.error).toBeNull();
    await admin.client.rpc("review_agency", {
      target: a.id,
      new_status: "suspended",
      reason: "Complaints",
    });
    const owner = a.owner.client;

    expect((await owner.from("cars").select()).data).toHaveLength(1);
    await owner.from("cars").update({ daily_price_minor: 1 }).eq("id", a.car.id);
    expect((await carRow(a.car.id)).daily_price_minor).toBe(4500);
    expect((await owner.from("cars").insert(newCar(a.id, a.branch.id))).error?.code).toBe("42501");
    expect((await owner.from("branches").insert(branchValues(a.id))).error?.code).toBe("42501");
    await owner.from("agencies").update({ name: "Renamed" }).eq("id", a.id);
    expect((await agencyRow(a.id)).name).not.toBe("Renamed");
    const stored = await owner.storage.from("documents").upload(`${a.id}/x.pdf`, PDF);
    expect(stored.error).not.toBeNull();
    for (const call of [
      owner.rpc("submit_agency", { target: a.id }),
      owner.rpc("create_invitation", { target: a.id, invitee: "n@example.test" }),
      owner.rpc("remove_staff", { target: a.id, member: a.staff.id }),
    ]) {
      expect((await call).error?.code).toBe("42501");
    }
  });
});

describe("cars and availability", () => {
  it("stores money in the branch currency and does not allow mixing", async () => {
    const a = await fleet();
    expect(a.car.currency).toBe("GBP");
    const euro = await a.owner.client
      .from("branches")
      .insert({ ...branchValues(a.id, "FR"), currency: "EUR" })
      .select()
      .single();
    const moved = await a.owner.client
      .from("cars")
      .update({ branch_id: euro.data!.id })
      .eq("id", a.car.id);
    expect(moved.error?.message).toBe("currency_mismatch");
  });

  it("stores whole days in UTC using the branch time zone, across a clock change", async () => {
    const a = await fleet();
    // British clocks go forward on 2027-03-28.
    await a.owner.client.rpc("block_car", {
      target_car: a.car.id,
      first_day: "2027-03-27",
      last_day: "2027-03-28",
    });
    const { data } = await a.owner.client.from("car_blocks").select().eq("car_id", a.car.id);
    expect(new Date(data![0].starts_at).toISOString()).toBe("2027-03-27T00:00:00.000Z");
    expect(new Date(data![0].ends_at).toISOString()).toBe("2027-03-28T23:00:00.000Z");
  });

  it("rejects overlapping blocks and marks blocked periods unavailable", async () => {
    const a = await fleet();
    await approveAll(admin.client, a.owner.client, a.id, a.car.id);
    const block = (from: number, to: number) =>
      a.owner.client.rpc("block_car", {
        target_car: a.car.id,
        first_day: day(from),
        last_day: day(to),
      });

    expect((await block(10, 12)).error).toBeNull();
    expect((await block(12, 14)).error?.code).toBe("23P01");
    expect((await block(13, 14)).error).toBeNull();
    expect(await isAvailable(a.owner.client, a.car.id, day(11), day(12))).toBe(false);
    expect(await isAvailable(a.owner.client, a.car.id, day(20), day(21))).toBe(true);
  });
});
