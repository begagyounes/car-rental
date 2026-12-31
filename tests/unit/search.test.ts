import { describe, expect, it } from "vitest";
import {
  addDays,
  cheaperDays,
  datesProblem,
  daysBetween,
  findPlace,
  isDay,
  parseIds,
  parseSearch,
  searchHref,
} from "@/lib/search";

const today = "2027-03-20";
const paramsOf = (href: string) => {
  const params: Record<string, string | string[]> = {};
  const search = new URL(href, "http://localhost").searchParams;
  for (const name of new Set(search.keys())) {
    const values = search.getAll(name);
    params[name] = values.length > 1 ? values : values[0];
  }
  return params;
};

describe("search address", () => {
  it("survives a round trip", () => {
    const query = parseSearch(
      {
        place: "London, GB",
        radius: "50",
        pickup: "2027-04-01",
        return: "2027-04-05",
        category: ["suv", "van"],
        transmission: "automatic",
        fuel: "diesel",
        seats: "7",
        maxPrice: "200.50",
        maxDeposit: "500",
        card: "amex",
        currency: "GBP",
        sort: "distance",
        month: "2027-06",
        compare: "de000000-0004-4000-8000-000000000001",
      },
      today,
    );
    expect(query.categories).toEqual(["suv", "van"]);
    expect(parseSearch(paramsOf(searchHref(query)), today)).toEqual(query);
  });

  it("falls back to safe values for anything it does not understand", () => {
    const query = parseSearch(
      {
        lat: "91",
        lng: "0",
        radius: "9999",
        pickup: "2027-02-30",
        return: "soon",
        category: "spaceship",
        transmission: "x",
        seats: "-2",
        card: "x",
        currency: "pounds",
        sort: "x",
        month: "2027-13",
        compare: "1,2",
      },
      today,
    );
    expect(query).toMatchObject({
      point: null,
      radius: 25,
      pickup: "2027-03-21",
      dropoff: "2027-03-24",
      categories: [],
      transmission: null,
      minSeats: null,
      card: null,
      currency: "",
      sort: "price",
      month: "2027-03",
      compare: [],
    });
  });

  it("prefers a typed city over a point, and moves the calendar with the dates", () => {
    const query = parseSearch({ lat: "51.5", lng: "-0.1" }, today);
    expect(query.point).toEqual({ lat: 51.5, lng: -0.1 });
    expect(searchHref(query)).toContain("lat=51.5");
    expect(searchHref(query, { place: "Paris, FR" })).not.toContain("lat=");
    const moved = searchHref(query, { pickup: "2027-05-01", dropoff: "2027-05-02" });
    expect(parseSearch(paramsOf(moved), today).month).toBe("2027-05");
  });

  it("compares at most four different cars", () => {
    const id = (n: number) => `de000000-0004-4000-8000-00000000000${n}`;
    expect(parseIds([1, 1, 2, 3, 4, 5].map(id).join(","))).toEqual([1, 2, 3, 4].map(id));
  });
});

describe("dates", () => {
  it("counts days across clock and leap changes", () => {
    expect(daysBetween("2027-03-27", "2027-03-29")).toBe(2);
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(isDay("2027-02-29")).toBe(false);
  });

  it("explains periods that cannot be searched", () => {
    const problem = (pickup: string, dropoff: string) => datesProblem({ pickup, dropoff }, today);
    expect(problem("2027-03-01", "2027-03-25")).toBe("past");
    expect(problem("2027-03-25", "2027-03-24")).toBe("order");
    expect(problem("2027-03-25", "2027-07-01")).toBe("long");
    expect(problem("2027-03-25", "2027-03-25")).toBeNull();
  });
});

describe("places and prices", () => {
  it("finds a city by its label or name", () => {
    const places = [
      { city: "London", country_code: "CA" },
      { city: "London", country_code: "GB" },
    ];
    expect(findPlace(places, " london, gb ")?.country_code).toBe("GB");
    expect(findPlace(places, "london")?.country_code).toBe("CA");
    expect(findPlace(places, "Rome")).toBeUndefined();
  });

  it("marks the cheapest third, and nothing when all days cost the same", () => {
    const month = (...prices: (number | null)[]) =>
      prices.map((lowest_price_minor, n) => ({ day: `2027-04-0${n + 1}`, lowest_price_minor }));
    expect([...cheaperDays(month(100, 130, 131, null, 190))]).toEqual(["2027-04-01", "2027-04-02"]);
    expect(cheaperDays(month(100, 100, null)).size).toBe(0);
    expect(cheaperDays([]).size).toBe(0);
  });
});
