import { randomUUID } from "node:crypto";
import { expect, test, type Browser, type Locator, type Page } from "@playwright/test";
import { en } from "../../src/content/en";
import { createUser, makeAdmin, PASSWORD, service } from "../helpers";

const inDays = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

async function signedInPage(browser: Browser, email: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/sign-in");
  await page.getByLabel(en.fields.email).fill(email);
  await page.getByLabel(en.fields.password).fill(PASSWORD);
  await page.getByRole("button", { name: en.signIn.submit }).click();
  await expect(page).not.toHaveURL("/sign-in");
  return page;
}

const documentItem = (scope: Page | Locator, type: keyof typeof en.documents.types) =>
  scope.getByRole("listitem", { name: en.documents.types[type] });

async function uploadDocument(
  page: Page,
  type: keyof typeof en.documents.types,
  expires?: string,
  size = 20,
) {
  const item = documentItem(page, type);
  await item.getByLabel(en.documents.file).setInputFiles({
    name: `${type}.pdf`,
    mimeType: "application/pdf",
    buffer: Buffer.concat([Buffer.from("%PDF-1.4 "), Buffer.alloc(size)]),
  });
  if (expires) await item.getByLabel(en.documents.expiresOn).fill(expires);
  await item.getByRole("button", { name: en.documents.upload }).click();
  await expect(item.getByRole("status")).toHaveText(en.documents.uploaded);
}

async function approveDocument(scope: Page | Locator, type: keyof typeof en.documents.types) {
  const item = documentItem(scope, type);
  await item.getByRole("button", { name: en.documents.approve }).click();
  await expect(item).toContainText(en.documents.status.approved);
}

test("register, verify, add a car, block dates, warn and invite staff", async ({ browser }) => {
  test.setTimeout(120_000);
  const run = randomUUID().slice(0, 6);
  const legalName = `Rentals ${run}`;
  const ownerUser = await createUser({ role: "agency", full_name: "Olive Owner" });
  const adminUser = await createUser();
  await makeAdmin(adminUser.id);
  const owner = await signedInPage(browser, ownerUser.email);
  const admin = await signedInPage(browser, adminUser.email);
  const status = owner.getByTestId("agency-status");

  await test.step("register and submit documents", async () => {
    await owner.getByRole("textbox", { name: en.agency.name, exact: true }).fill(legalName);
    await owner.getByRole("textbox", { name: en.agency.registrationNumber, exact: true }).fill("REG-1");
    await owner.getByRole("textbox", { name: en.agency.phone, exact: true }).fill("020 0000 0000");
    await owner.getByRole("textbox", { name: en.agency.country, exact: true }).fill("gb");
    await owner.getByRole("button", { name: en.agency.register.submit }).click();
    await expect(status).toHaveText(en.agency.status.draft);

    await owner.getByRole("button", { name: en.agency.submit }).click();
    await expect(owner.locator("form [role=alert]")).toHaveText(en.errors.missing_documents);

    await owner.goto("/agency/documents");
    // Well over the 1 MB that server actions accept by default.
    await uploadDocument(owner, "business_registration", undefined, 5 * 1024 * 1024);
    await uploadDocument(owner, "agency_insurance", inDays(365));
    await owner.goto("/agency");
    await owner.getByRole("button", { name: en.agency.submit }).click();
    await expect(status).toHaveText(en.agency.status.pending);
  });

  await test.step("admin approves the agency", async () => {
    await admin.reload();
    await admin.getByRole("link", { name: legalName, exact: true }).first().click();
    const view = documentItem(admin, "business_registration").getByRole("link", {
      name: en.documents.view,
    });
    const href = (await view.getAttribute("href"))!;
    const opened = await admin.request.get(href);
    expect(opened.ok()).toBe(true);
    expect((await opened.body()).length).toBeGreaterThan(5 * 1024 * 1024);
    const views = await service
      .from("document_access_log")
      .select("id")
      .eq("document_id", href.split("/").pop()!);
    expect(views.data).toHaveLength(1);

    const stranger = await createUser({ role: "agency" });
    const other = await signedInPage(browser, stranger.email);
    expect((await other.request.get(href)).status()).toBe(404);

    await approveDocument(admin, "business_registration");
    await approveDocument(admin, "agency_insurance");
    const decision = admin.getByRole("region", { name: en.agency.details });
    await decision.getByRole("button", { name: en.admin.approve }).click();
    await expect(admin.getByTestId("agency-status")).toHaveText(en.agency.status.approved);
    await owner.reload();
    await expect(status).toHaveText(en.agency.status.approved);
  });

  await test.step("add a branch and a car", async () => {
    await owner.goto("/agency/branches");
    const add = owner.getByRole("region", { name: en.branches.add });
    await add.getByRole("textbox", { name: en.branches.name, exact: true }).fill("Central");
    await add.getByRole("textbox", { name: en.branches.address, exact: true }).fill("1 High Street");
    await add.getByRole("textbox", { name: en.branches.city, exact: true }).fill("London");
    await add.getByRole("textbox", { name: en.agency.country, exact: true }).fill("GB");
    await add.getByRole("textbox", { name: en.branches.latitude, exact: true }).fill("51.5");
    await add.getByRole("textbox", { name: en.branches.longitude, exact: true }).fill("-0.12");
    await add.getByRole("combobox", { name: en.branches.timezone }).selectOption("Europe/London");
    await add.getByRole("textbox", { name: en.agency.phone, exact: true }).fill("020 0000 0000");
    await add.getByRole("combobox", { name: en.branches.currency }).selectOption("GBP");
    await add.getByRole("button", { name: en.branches.save }).click();
    await expect(owner.getByText("1 High Street, London")).toBeVisible();

    await owner.goto("/agency/cars");
    await owner.getByRole("textbox", { name: en.cars.make, exact: true }).fill("Make");
    await owner.getByRole("textbox", { name: en.cars.model, exact: true }).fill("Model");
    await owner.getByRole("spinbutton", { name: en.cars.year, exact: true }).fill("2024");
    await owner.getByRole("spinbutton", { name: en.cars.seats, exact: true }).fill("5");
    await owner.getByRole("textbox", { name: en.cars.plate, exact: true }).fill(`P-${run}`);
    await owner.getByRole("textbox", { name: en.cars.dailyPrice, exact: true }).fill("45.505");
    await owner.getByRole("textbox", { name: en.cars.deposit, exact: true }).fill("300");
    await owner.getByLabel(en.cars.cardTypes.visa_credit).check();
    await owner.getByRole("button", { name: en.cars.save }).click();
    await expect(owner.locator("form [role=alert]")).toHaveText(en.errors.money);
    // The rest of the form is kept after an error.
    await owner.getByRole("textbox", { name: en.cars.dailyPrice, exact: true }).fill("45.50");
    await owner.getByRole("button", { name: en.cars.save }).click();
    await expect(owner).toHaveURL(/\/agency\/cars\/[0-9a-f-]{36}$/);
    await expect(owner.getByTestId("car-status")).toHaveText(en.cars.status.pending);
  });

  const carUrl = owner.url();

  await test.step("documents and approval make the car available", async () => {
    await uploadDocument(owner, "car_registration", inDays(365));
    await uploadDocument(owner, "car_insurance", inDays(365));
    await admin.reload();
    const car = admin.getByRole("region", { name: `Make Model (P-${run})` });
    await approveDocument(car, "car_registration");
    await approveDocument(car, "car_insurance");
    await car.getByRole("button", { name: en.admin.approve }).click();
    await expect(car).toContainText(en.cars.status.approved);
    await owner.reload();
    await expect(owner.getByTestId("car-availability")).toHaveText(en.cars.available);
  });

  await test.step("block dates and add a photo", async () => {
    const day = inDays(40);
    await owner.goto(`${carUrl}?month=${day.slice(0, 7)}`);
    const calendar = owner.getByRole("region", { name: en.calendar.title });
    const block = async () => {
      await calendar.getByLabel(en.calendar.firstDay).fill(day);
      await calendar.getByLabel(en.calendar.lastDay).fill(day);
      await calendar.getByRole("button", { name: en.calendar.block }).click();
    };
    await block();
    await expect(calendar.locator(`[data-day="${day}"]`)).toHaveAttribute("data-state", "blocked");
    await block();
    await expect(calendar.locator("form [role=alert]")).toHaveText(en.errors.overlap);

    const photos = owner.getByRole("region", { name: en.cars.photos });
    await photos.getByLabel(en.cars.photoFile).setInputFiles({
      name: "car.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGBgAAAABQABh6FO1AAAAABJRU5ErkJggg==",
        "base64",
      ),
    });
    await photos.getByRole("button", { name: en.cars.addPhoto }).click();
    await expect(photos.getByRole("img", { name: en.cars.photoAlt })).toBeVisible();
  });

  await test.step("warns before a document expires", async () => {
    await service
      .from("documents")
      .update({ expires_on: inDays(5) })
      .eq("file_name", "car_insurance.pdf")
      .eq("car_id", carUrl.split("/").pop()!);
    await owner.goto("/agency");
    await expect(owner.getByRole("region", { name: en.alerts.title })).toContainText(
      `${en.documents.types.car_insurance} ${en.alerts.expiring} ${inDays(5)}`,
    );
  });

  await test.step("invite staff", async () => {
    const staffUser = await createUser({ role: "agency", full_name: "Sam Staff" });
    await owner.goto("/agency/staff");
    await owner.getByLabel(en.staff.email).fill(staffUser.email);
    await owner.getByRole("button", { name: en.staff.send }).click();
    const link = await owner.getByLabel(en.staff.copyLink).inputValue();
    expect(link).toContain("/invite/");

    const staff = await signedInPage(browser, staffUser.email);
    await staff.goto(link);
    await staff.getByRole("button", { name: en.invite.accept }).click();
    await expect(staff).toHaveURL("/agency");
    await expect(staff.getByRole("main")).toContainText(
      `${legalName}: ${en.agency.status.approved} (${en.agency.memberRole.staff})`,
    );
    await expect(staff.getByRole("region", { name: en.agency.details })).toHaveCount(0);
  });
});
