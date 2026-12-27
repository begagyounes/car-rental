import { afterAll, describe, expect, it } from "vitest";
import { anonClient, createUser, PASSWORD, service } from "../helpers";

const userIds: string[] = [];

afterAll(async () => {
  await Promise.all(userIds.map((id) => service.auth.admin.deleteUser(id)));
});

describe("sign-up with an email that already has an account", () => {
  it("does not reveal the account through the auth API", async () => {
    const { id, email } = await createUser({ full_name: "Real Name", role: "agency" });
    userIds.push(id);

    const { data, error } = await anonClient().auth.signUp({ email, password: PASSWORD });

    expect(error).toBeNull();
    expect(data.session).toBeNull();
    expect(data.user?.id).not.toBe(id);
    expect(data.user?.identities).toEqual([]);
    expect(data.user?.user_metadata).toEqual({});
  });
});
