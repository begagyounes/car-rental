import { spawnSync } from "node:child_process";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { anonClient, service } from "../helpers";

function demo(args: string[] = [], env: Record<string, string> = {}) {
  return spawnSync(process.execPath, ["scripts/demo-data.mjs", ...args], {
    env: { ...process.env, ...env },
    encoding: "utf8",
  });
}

async function demoCars() {
  const { data, error } = await service.from("cars").select("id").like("plate", "DEMO-%");
  if (error) throw error;
  return data.length;
}

describe("demo data", () => {
  let hadDemoData = false;
  beforeAll(async () => {
    hadDemoData = (await demoCars()) > 0;
  });
  // Leaves a developer's own demo data in place.
  afterAll(() => {
    if (!hadDemoData) demo(["--remove"]);
  });

  it("refuses any database that is not local, before changing anything", () => {
    for (const url of ["https://abc.supabase.co", "http://localhost.example.com", ""]) {
      const result = demo([], { NEXT_PUBLIC_SUPABASE_URL: url });
      expect(result.status).toBe(1);
      expect(result.stderr).toContain("Nothing was changed");
    }
  });

  it("can run twice, is found by visitors and does not touch other data", async () => {
    const other = await service.from("agencies").insert({ name: "Not demo" }).select().single();
    expect(demo().status).toBe(0);
    expect(demo().status).toBe(0);
    expect(await demoCars()).toBe(42);

    const pickup = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
    const { data } = await anonClient().rpc("search_cars", {
      lat: 51.5,
      lng: -0.12,
      radius_km: 50,
      pickup,
      dropoff: pickup,
      wanted_currency: "GBP",
    });
    expect(data!.length).toBeGreaterThan(10);

    const kept = await service.from("agencies").select("id").eq("id", other.data!.id);
    expect(kept.data).toHaveLength(1);
    await service.from("agencies").delete().eq("id", other.data!.id);
  });
});
