import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  addMember,
  anonClient,
  createAgency,
  createUser,
  makeAdmin,
  service,
  signedIn,
  type Db,
} from "../helpers";

type Account = { id: string; client: Db };

const userIds: string[] = [];
const agencyIds: string[] = [];

async function account(metadata: Record<string, string> = {}): Promise<Account> {
  const user = await createUser(metadata);
  userIds.push(user.id);
  return { id: user.id, client: await signedIn(user.email) };
}

let customer: Account;
let ownerA: Account;
let staffA: Account;
let ownerB: Account;
let unlinked: Account;
let admin: Account;
let agencyA: string;
let agencyB: string;

beforeAll(async () => {
  [customer, ownerA, staffA, ownerB, unlinked, admin] = await Promise.all([
    account(),
    account({ role: "agency" }),
    account({ role: "agency" }),
    account({ role: "agency" }),
    account({ role: "agency" }),
    account(),
  ]);
  await makeAdmin(admin.id);
  agencyA = (await createAgency("Agency A")).id;
  agencyB = (await createAgency("Agency B")).id;
  agencyIds.push(agencyA, agencyB);
  await addMember(agencyA, ownerA.id, "owner");
  await addMember(agencyA, staffA.id, "staff");
  await addMember(agencyB, ownerB.id, "owner");
});

afterAll(async () => {
  await service.from("agencies").delete().in("id", agencyIds);
  await Promise.all(userIds.map((id) => service.auth.admin.deleteUser(id)));
});

async function agencyRow(id: string) {
  const { data } = await service.from("agencies").select().eq("id", id).single();
  return data!;
}

async function membership(agencyId: string, userId: string) {
  const { data } = await service
    .from("agency_members")
    .select("role")
    .eq("agency_id", agencyId)
    .eq("user_id", userId)
    .maybeSingle();
  return data?.role ?? null;
}

async function roleOf(userId: string) {
  const { data } = await service.from("profiles").select("role").eq("id", userId).single();
  return data!.role;
}

describe("roles", () => {
  it("gives new accounts the customer or agency role", async () => {
    expect(await roleOf(customer.id)).toBe("customer");
    expect(await roleOf(ownerA.id)).toBe("agency");
  });

  it("ignores an admin role requested at sign-up", async () => {
    const sneaky = await account({ role: "admin" });
    expect(await roleOf(sneaky.id)).toBe("customer");
  });

  it.each(["admin", "agency"] as const)("stops a user changing their role to %s", async (role) => {
    const { error } = await customer.client.from("profiles").update({ role }).eq("id", customer.id);
    expect(error?.code).toBe("42501");
    expect(await roleOf(customer.id)).toBe("customer");
  });

  it("does not let editing account metadata change the role", async () => {
    await customer.client.auth.updateUser({ data: { role: "admin" } });
    expect(await roleOf(customer.id)).toBe("customer");
  });
});

describe("profiles", () => {
  it("shows a user only their own profile", async () => {
    const { data } = await customer.client.from("profiles").select("id");
    expect(data).toEqual([{ id: customer.id }]);
  });

  it("lets a user rename themselves but nobody else", async () => {
    await customer.client.from("profiles").update({ full_name: "Me" }).eq("id", customer.id);
    await customer.client.from("profiles").update({ full_name: "Hacked" }).eq("id", ownerA.id);
    const { data } = await service
      .from("profiles")
      .select("id, full_name")
      .in("id", [customer.id, ownerA.id]);
    expect(data?.find((p) => p.id === customer.id)?.full_name).toBe("Me");
    expect(data?.find((p) => p.id === ownerA.id)?.full_name).toBe("");
  });

  it("shows nothing to visitors who are not signed in", async () => {
    for (const table of ["profiles", "agencies", "agency_members"] as const) {
      const { data, error } = await anonClient().from(table).select();
      expect(error?.code).toBe("42501");
      expect(data).toBeNull();
    }
  });
});

describe("agency isolation", () => {
  it("shows members only their own agency", async () => {
    for (const member of [ownerA, staffA]) {
      const { data } = await member.client.from("agencies").select("id");
      expect(data).toEqual([{ id: agencyA }]);
    }
  });

  it("shows members only their own agency's memberships", async () => {
    const { data } = await ownerA.client.from("agency_members").select("agency_id");
    expect(data).toHaveLength(2);
    expect(data?.every((row) => row.agency_id === agencyA)).toBe(true);
  });

  it("shows no agency to customers or unlinked agency accounts", async () => {
    for (const other of [customer, unlinked]) {
      expect((await other.client.from("agencies").select()).data).toEqual([]);
      expect((await other.client.from("agency_members").select()).data).toEqual([]);
    }
  });

  it("stops one agency changing or deleting another", async () => {
    await ownerA.client.from("agencies").update({ name: "Taken" }).eq("id", agencyB);
    await ownerA.client.from("agencies").delete().eq("id", agencyB);
    expect((await agencyRow(agencyB)).name).toBe("Agency B");
  });
});

describe("agency status", () => {
  it.each([
    ["owner", () => ownerA],
    ["staff", () => staffA],
    ["another agency", () => ownerB],
    ["customer", () => customer],
  ])("cannot be changed by %s", async (_who, who) => {
    await who().client.from("agencies").update({ status: "approved" }).eq("id", agencyA);
    expect((await agencyRow(agencyA)).status).toBe("pending");
  });

  it("cannot be set by creating an already approved agency", async () => {
    const { error } = await ownerA.client
      .from("agencies")
      .insert({ name: "Self approved", status: "approved" });
    expect(error?.code).toBe("42501");
  });

  it("can be changed by an admin", async () => {
    const { error } = await admin.client
      .from("agencies")
      .update({ status: "approved" })
      .eq("id", agencyB);
    expect(error).toBeNull();
    expect((await agencyRow(agencyB)).status).toBe("approved");
  });
});

describe("agency membership", () => {
  it.each([
    ["a customer", () => customer],
    ["an unlinked agency account", () => unlinked],
    ["a member of another agency", () => ownerB],
  ])("cannot be joined by %s", async (_who, who) => {
    for (const role of ["staff", "owner"] as const) {
      const { error } = await who()
        .client.from("agency_members")
        .insert({ agency_id: agencyA, user_id: who().id, role });
      expect(error?.code).toBe("42501");
    }
    expect(await membership(agencyA, who().id)).toBeNull();
  });

  it("does not let staff make themselves owner", async () => {
    await staffA.client
      .from("agency_members")
      .update({ role: "owner" })
      .eq("agency_id", agencyA)
      .eq("user_id", staffA.id);
    const { error } = await staffA.client
      .from("agency_members")
      .upsert({ agency_id: agencyA, user_id: staffA.id, role: "owner" });
    expect(error?.code).toBe("42501");
    expect(await membership(agencyA, staffA.id)).toBe("staff");
  });

  it("does not let a member move their membership to another agency", async () => {
    await staffA.client
      .from("agency_members")
      .update({ agency_id: agencyB })
      .eq("user_id", staffA.id);
    expect(await membership(agencyA, staffA.id)).toBe("staff");
    expect(await membership(agencyB, staffA.id)).toBeNull();
  });

  it("does not let staff remove the owner", async () => {
    await staffA.client.from("agency_members").delete().eq("user_id", ownerA.id);
    expect(await membership(agencyA, ownerA.id)).toBe("owner");
  });

  it("can be granted by an admin", async () => {
    const { error } = await admin.client
      .from("agency_members")
      .insert({ agency_id: agencyB, user_id: unlinked.id, role: "staff" });
    expect(error).toBeNull();
    expect(await membership(agencyB, unlinked.id)).toBe("staff");
  });
});
