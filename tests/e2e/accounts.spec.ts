import { execFileSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { en } from "../../src/content/en";
import {
  addMember,
  createAgency,
  createUser,
  newEmail,
  PASSWORD,
  service,
} from "../helpers";

const MAILPIT = "http://127.0.0.1:54324/api/v1";

async function emailLink(to: string, subject: string): Promise<string> {
  let link = "";
  await expect
    .poll(async () => {
      const query = encodeURIComponent(`to:"${to}" subject:"${subject}"`);
      const found = await (await fetch(`${MAILPIT}/search?query=${query}`)).json();
      if (!found.messages?.length) return "";
      const message = await (await fetch(`${MAILPIT}/message/${found.messages[0].ID}`)).json();
      link = /href="([^"]+)"/.exec(message.HTML)?.[1].replaceAll("&amp;", "&") ?? "";
      return link;
    })
    .not.toBe("");
  return link;
}

async function signUp(page: Page, email: string, account: "customer" | "agency") {
  await page.goto("/sign-up");
  await page.getByLabel(en.fields.fullName).fill("Test Person");
  await page.getByLabel(en.fields.email).fill(email);
  await page.getByLabel(en.fields.password).fill(PASSWORD);
  await page.getByLabel(en.fields[account]).check();
  await page.getByRole("button", { name: en.signUp.submit }).click();
  await expect(page.getByRole("main").getByRole("status")).toHaveText(en.signUp.checkEmail);
}

async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.goto("/sign-in");
  await page.getByLabel(en.fields.email).fill(email);
  await page.getByLabel(en.fields.password).fill(password);
  await page.getByRole("button", { name: en.signIn.submit }).click();
}

const heading = (page: Page, name: string) => page.getByRole("heading", { name });

async function expectOnlyOwnArea(page: Page, own: "customer" | "agency" | "admin") {
  for (const area of ["customer", "agency", "admin"] as const) {
    await page.goto(`/${area}`);
    await expect(page).toHaveURL(`/${own}`);
    await expect(heading(page, en.areas[own].title)).toBeVisible();
  }
}

test("signed-out visitors are sent to sign in", async ({ page }) => {
  for (const path of ["/customer", "/agency", "/admin"]) {
    await page.goto(path);
    await expect(page).toHaveURL("/sign-in");
  }
});

for (const account of ["customer", "agency"] as const) {
  test(`${account}: sign up, confirm, stay in own area, sign out`, async ({ page }) => {
    const email = newEmail();
    await signUp(page, email, account);

    await signIn(page, email);
    await expect(page.locator("form [role=alert]")).toHaveText(en.errors.credentials);

    await page.goto(await emailLink(email, "Confirm your account"));
    await expect(page).toHaveURL(`/${account}`);
    await expectOnlyOwnArea(page, account);

    await page.getByRole("button", { name: en.nav.signOut }).click();
    await expect(page).toHaveURL("/sign-in");
    await page.goto(`/${account}`);
    await expect(page).toHaveURL("/sign-in");
  });
}

test("an admin made by the script reaches only the admin area", async ({ page }) => {
  const email = newEmail();
  const password = `${PASSWORD}-admin`;
  execFileSync(process.execPath, ["scripts/create-admin.mjs"], {
    env: { ...process.env, ADMIN_EMAIL: email, ADMIN_PASSWORD: password },
  });

  await signIn(page, email, password);
  await expect(page).toHaveURL("/admin");
  await expectOnlyOwnArea(page, "admin");
});

test("an agency member sees their own agency and not others", async ({ page }) => {
  const user = await createUser({ role: "agency" });
  const own = await createAgency(`Own ${user.id}`);
  const other = await createAgency(`Other ${user.id}`);
  await addMember(own.id, user.id, "owner");

  await signIn(page, user.email);
  await expect(page.getByRole("listitem")).toHaveText(
    `${own.name}: ${en.areas.agency.status.pending} (${en.areas.agency.memberRole.owner})`,
  );
  await expect(page.getByText(other.name)).toHaveCount(0);

  await service.from("agencies").delete().in("id", [own.id, other.id]);
});

test("password reset replaces the old password", async ({ page }) => {
  const { email } = await createUser();
  const next = "Changed-passw0rd";

  await page.goto("/forgot-password");
  await page.getByLabel(en.fields.email).fill(email);
  await page.getByRole("button", { name: en.forgot.submit }).click();
  await expect(page.getByRole("main").getByRole("status")).toHaveText(en.forgot.sent);

  const link = await emailLink(email, "Reset your password");
  await page.goto(link);
  await expect(page).toHaveURL("/reset-password");
  await page.getByLabel(en.fields.newPassword).fill(next);
  await page.getByRole("button", { name: en.reset.submit }).click();
  await expect(page).toHaveURL("/customer");

  await page.getByRole("button", { name: en.nav.signOut }).click();
  await signIn(page, email);
  await expect(page.locator("form [role=alert]")).toHaveText(en.errors.credentials);
  await signIn(page, email, next);
  await expect(page).toHaveURL("/customer");

  // The link works once.
  await page.goto(link);
  await expect(page).toHaveURL("/sign-in?error=link");
  await expect(page.getByText(en.errors.link)).toBeVisible();
});

test("signing up with an email that has an account says what to do", async ({ page }) => {
  const { id, email } = await createUser();

  await page.goto("/sign-up");
  await page.getByLabel(en.fields.fullName).fill("Test Person");
  await page.getByLabel(en.fields.email).fill(email);
  await page.getByLabel(en.fields.password).fill(PASSWORD);
  await page.getByLabel(en.fields.agency).check();
  await page.getByRole("button", { name: en.signUp.submit }).click();

  const alert = page.locator("form [role=alert]");
  await expect(alert).toContainText(en.errors.accountExists);
  await alert.getByRole("link", { name: en.signIn.forgot }).click();
  await expect(page).toHaveURL("/forgot-password");

  await service.auth.admin.deleteUser(id);
});
