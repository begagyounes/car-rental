import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { en } from "../../src/content/en";
import { addBranch, addCar, approveAll, change, day, newCar, world } from "../fixtures";
import { PASSWORD, service } from "../helpers";

const w = world();
const city = `Testville ${randomUUID().slice(0, 6)}`;
const place = { latitude: -40 - Math.random() * 20, longitude: -140 - Math.random() * 20 };
let customerEmail = "";
let ownerEmail = "";
let cheapId = "";

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  const admin = await w.account("admin");
  customerEmail = (await w.account("customer")).email;
  const agency = await w.agency();
  ownerEmail = agency.owner.email;
  const owner = agency.owner.client;
  const branch = await addBranch(owner, agency.id);
  await change(service.from("branches").update({ ...place, city }).eq("id", branch.id));
  const cheap = await addCar(owner, agency.id, branch.id);
  cheapId = cheap.id;
  const { data: suv, error } = await owner
    .from("cars")
    .insert({
      ...newCar(agency.id, branch.id),
      make: "Bigger",
      category: "suv",
      transmission: "automatic",
      daily_price_minor: 9000,
      insurance: "comprehensive",
      excess_minor: 50000,
    } as never)
    .select()
    .single();
  if (error) throw error;
  await approveAll(admin.client, owner, agency.id, cheap.id);
  await approveAll(admin.client, owner, agency.id, suv.id);
  // The cheap car is taken on the chosen dates, but free two days later.
  await change(
    owner.rpc("block_car", { target_car: cheap.id, first_day: day(30), last_day: day(31) }),
  );
});
test.afterAll(w.cleanUp);

// Tests never call the real map server. The style has something to draw, so the
// map is only ready when its background worker runs.
const land = {
  type: "Feature",
  properties: {},
  geometry: { type: "Polygon", coordinates: [[[-180, -80], [180, -80], [180, 80], [-180, 80], [-180, -80]]] },
};
const style = {
  version: 8,
  sources: { land: { type: "geojson", data: land } },
  layers: [{ id: "land", type: "fill", source: "land", paint: { "fill-color": "#ddd" } }],
};
test.beforeEach(async ({ context }) => {
  await context.route("https://tiles.openfreemap.org/**", (route) =>
    route.fulfill({ json: style }),
  );
});

const cards = (page: Page) =>
  page.getByRole("region", { name: en.search.results }).locator("[data-car]");
const at = (pickup: number, dropoff: number) =>
  `/search?place=${encodeURIComponent(`${city}, GB`)}&pickup=${day(pickup)}&return=${day(dropoff)}`;

test("a visitor searches, filters, moves dates and compares", async ({ page }) => {
  await test.step("search by city and dates", async () => {
    await page.goto("/");
    await page.getByRole("link", { name: en.nav.search }).click();
    await page.getByLabel(en.search.place).fill(city);
    await page.getByLabel(en.search.pickup).fill(day(40));
    await page.getByLabel(en.search.dropoff).fill(day(42));
    await page.getByRole("button", { name: en.search.submit, exact: true }).click();
    await expect(page.getByTestId("count")).toHaveText(en.search.count(2));
    await expect(cards(page).first()).toContainText("£90.00");
    await expect(cards(page).last()).toContainText("£180.00");
    const map = page.getByTestId("map");
    await expect(map).toHaveAttribute("data-state", "ready");
    await expect(map.locator(".maplibregl-marker")).toHaveCount(1);
    await map.locator(".maplibregl-marker").click();
    await expect(map.getByRole("link", { name: /Make Model: £90.00/ })).toBeVisible();
  });

  await test.step("filter", async () => {
    await page.getByText(en.search.filters, { exact: true }).click();
    await page.getByLabel(en.cars.categories.suv).check();
    await page.getByRole("button", { name: en.search.submit, exact: true }).click();
    await expect(page.getByTestId("count")).toHaveText(en.search.count(1));
    await expect(cards(page)).toContainText("Bigger");
    // The filter is kept in the address.
    await page.reload();
    await expect(page.getByLabel(en.cars.categories.suv)).toBeChecked();
    await page.getByLabel(en.search.maxPrice).fill("100");
    await page.getByRole("button", { name: en.search.submit, exact: true }).click();
    await expect(page.getByText(en.search.noResults)).toBeVisible();
  });

  await test.step("nearby dates", async () => {
    await page.goto(at(30, 31));
    await expect(page.getByTestId("count")).toHaveText(en.search.count(1));
    const nearby = page.getByRole("region", { name: en.search.nearbyDates });
    await expect(nearby.locator("[data-shift='0']")).toContainText("£90.00");
    await expect(nearby.locator("[data-shift='2']")).toContainText("£45.00");
    await nearby.locator("[data-shift='2'] a").click();
    await expect(page.getByLabel(en.search.pickup)).toHaveValue(day(32));
    await expect(page.getByTestId("count")).toHaveText(en.search.count(2));
  });

  await test.step("compare", async () => {
    await cards(page).first().getByRole("link", { name: en.compare.add, exact: true }).click();
    await expect(page.getByText(en.compare.open(1))).toBeVisible();
    await cards(page).last().getByRole("link", { name: en.compare.add, exact: true }).click();
    await page.getByRole("link", { name: en.compare.open(2) }).click();
    const row = (name: string) =>
      page.getByRole("row").filter({ has: page.getByRole("rowheader", { name, exact: true }) });
    await expect(row(en.listing.insurance)).toContainText(en.listing.notStated);
    await expect(row(en.listing.insurance)).toContainText(en.cars.insurances.comprehensive);
    await expect(row(en.listing.excess)).toContainText("£500.00");
    await expect(row(en.listing.totalRow).getByRole("cell").first()).toContainText(en.compare.lowest);
  });
});

test("searches around the visitor and keeps working without the map", async ({ browser }) => {
  const context = await browser.newContext({ geolocation: place, permissions: ["geolocation"] });
  await context.route("https://tiles.openfreemap.org/**", (route) => route.abort());
  const page = await context.newPage();
  await page.goto(`/search?pickup=${day(40)}&return=${day(42)}`);
  await page.getByRole("button", { name: en.search.nearMe }).click();
  await expect(page.getByTestId("count")).toHaveText(en.search.count(2));
  await expect(page.getByText(en.search.aroundPoint)).toBeVisible();
  await expect(page.getByText(en.map.failed)).toBeVisible();
  await context.close();
});

test("explains dates and cities it cannot search", async ({ page }) => {
  const alert = page.locator("main [role=alert]");
  await page.goto(at(10, 8));
  await expect(alert).toHaveText(en.search.dates.order);
  await page.goto(at(10, 200));
  await expect(alert).toHaveText(en.search.dates.long);
  await page.goto("/search?place=Nowhere-at-all");
  await expect(page.getByText(en.search.unknownPlace)).toBeVisible();
});

test("an agency sets a cheaper day, which the calendar shows", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel(en.fields.email).fill(ownerEmail);
  await page.getByLabel(en.fields.password).fill(PASSWORD);
  await page.getByRole("button", { name: en.signIn.submit }).click();
  await expect(page).toHaveURL("/agency");
  await page.goto(`/agency/cars/${cheapId}`);
  const prices = page.getByRole("region", { name: en.cars.prices.title });
  const add = async (from: string, to: string) => {
    await prices.getByLabel(en.calendar.firstDay).fill(from);
    await prices.getByLabel(en.calendar.lastDay).fill(to);
    await prices.getByLabel(en.cars.dailyPrice).fill("30");
    await prices.getByRole("button", { name: en.cars.prices.add }).click();
  };
  await add(day(45), day(45));
  await expect(prices.getByText("£30.00")).toBeVisible();
  await add(day(44), day(46));
  await expect(prices.getByRole("alert")).toHaveText(en.errors.priceOverlap);

  await page.goto(`/cars/${cheapId}?pickup=${day(45)}&return=${day(47)}`);
  // One day at 30 and one at 45.
  await expect(page.getByTestId("total")).toContainText("£75.00");
  const cell = page.locator(`[data-day="${day(45)}"]`);
  await expect(cell).toHaveAttribute("data-state", "cheaper");
  await expect(cell).toContainText("£30.00");
});

test("a customer saves a car and removes it again", async ({ page }) => {
  await page.goto(at(40, 42));
  await expect(cards(page).first().getByRole("link", { name: en.listing.signInToSave })).toBeVisible();

  await page.goto("/sign-in");
  await page.getByLabel(en.fields.email).fill(customerEmail);
  await page.getByLabel(en.fields.password).fill(PASSWORD);
  await page.getByRole("button", { name: en.signIn.submit }).click();
  await expect(page).toHaveURL("/customer");

  await page.goto(at(40, 42));
  const first = cards(page).first();
  await first.getByRole("button", { name: en.listing.save }).click();
  await expect(first.getByRole("button", { name: en.listing.unsave })).toBeVisible();
  await page.goto("/customer/favorites");
  await expect(page.locator(`[data-car="${cheapId}"]`)).toBeVisible();

  await change(service.from("cars").update({ status: "suspended" }).eq("id", cheapId));
  await page.reload();
  await expect(page.getByText(en.favorites.unlisted)).toBeVisible();
  await page.getByRole("button", { name: en.listing.unsave }).click();
  await expect(page.getByText(en.favorites.none)).toBeVisible();
});
