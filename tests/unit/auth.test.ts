import { describe, expect, it } from "vitest";
import { homeFor, requiresSignIn } from "@/lib/auth/roles";
import { signUpProblem } from "@/lib/auth/sign-up-problem";
import { parsePassword, parseSignIn, parseSignUp } from "@/lib/auth/validation";

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

const valid = {
  fullName: " Sam Doe ",
  email: " sam@example.test ",
  password: "passw0rdd",
  role: "agency",
};

describe("parseSignUp", () => {
  it("accepts valid input and trims it", () => {
    expect(parseSignUp(form(valid))).toEqual({
      ok: true,
      value: {
        fullName: "Sam Doe",
        email: "sam@example.test",
        password: "passw0rdd",
        role: "agency",
      },
    });
  });

  it.each([
    ["admin role", { role: "admin" }],
    ["unknown role", { role: "" }],
    ["blank name", { fullName: "   " }],
    ["long name", { fullName: "a".repeat(101) }],
    ["bad email", { email: "sam@" }],
  ])("rejects %s", (_name, change) => {
    expect(parseSignUp(form({ ...valid, ...change })).ok).toBe(false);
  });
});

describe("parsePassword", () => {
  it.each(["short1", "lettersonly", "12345678", `a1${"x".repeat(71)}`, `a1${"é".repeat(36)}`])(
    "rejects %s",
    (password) => {
      expect(parsePassword(form({ password })).ok).toBe(false);
    },
  );
});

describe("parseSignIn", () => {
  it("does not apply strength rules to an existing password", () => {
    expect(parseSignIn(form({ email: "a@b.co", password: "x" })).ok).toBe(true);
  });
});

describe("routing", () => {
  it("sends each role to its own area", () => {
    expect([homeFor("customer"), homeFor("agency"), homeFor("admin")]).toEqual([
      "/customer",
      "/agency",
      "/admin",
    ]);
  });

  it("protects the areas and their sub-pages only", () => {
    expect(["/admin", "/agency/cars", "/customer", "/reset-password"].every(requiresSignIn)).toBe(
      true,
    );
    expect(["/", "/sign-in", "/agencyx", "/auth/confirm"].some(requiresSignIn)).toBe(false);
  });
});

describe("signUpProblem", () => {
  it.each([
    ["an existing email error", null, { code: "user_already_exists" }, "accountExists"],
    ["a hidden existing account", { identities: [] }, null, "accountExists"],
    ["a weak password", null, { code: "weak_password" }, "password"],
    ["any other error", null, { code: "unexpected_failure" }, "generic"],
    ["a new account", { identities: [{}] }, null, null],
  ])("handles %s", (_name, user, error, expected) => {
    expect(signUpProblem(user, error)).toBe(expected);
  });
});
