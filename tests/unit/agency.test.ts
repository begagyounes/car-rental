import { describe, expect, it } from "vitest";
import { isBlocked, monthGrid, parseMonth, shiftMonth } from "@/lib/calendar";
import { file } from "@/lib/form";
import { parseMoney, toAmount } from "@/lib/money";

describe("money", () => {
  it.each([
    ["45", "GBP", 4500],
    ["45.5", "GBP", 4550],
    ["0.29", "EUR", 29],
    ["1500", "JPY", 1500],
    ["1.234", "KWD", 1234],
  ])("reads %s %s as %i", (text, currency, minor) => {
    expect(parseMoney(text, currency)).toBe(minor);
    expect(parseMoney(toAmount(minor, currency), currency)).toBe(minor);
  });

  it.each([
    ["45.505", "GBP"],
    ["1.5", "JPY"],
    ["-1", "GBP"],
    ["1,000", "GBP"],
    ["", "GBP"],
    ["1e3", "GBP"],
  ])("rejects %s %s", (text, currency) => {
    expect(parseMoney(text, currency)).toBeNull();
  });
});

describe("calendar", () => {
  // 27 and 28 March 2027 in London, across the clock change.
  const blocks = [{ starts_at: "2027-03-27T00:00:00Z", ends_at: "2027-03-28T23:00:00Z" }];

  it("marks exactly the blocked days in the branch time zone", () => {
    const days = ["2027-03-26", "2027-03-27", "2027-03-28", "2027-03-29"];
    expect(days.map((d) => isBlocked(d, blocks, "Europe/London"))).toEqual([
      false,
      true,
      true,
      false,
    ]);
  });

  it("lays out months starting on Monday", () => {
    expect(monthGrid("2027-02").days).toHaveLength(28);
    expect(monthGrid("2027-03").leading).toBe(0);
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
    expect(parseMonth("2027-13", "2027-01")).toBe("2027-01");
  });
});

describe("uploads", () => {
  function form(type: string, size: number) {
    const data = new FormData();
    data.set("file", new File([new Uint8Array(size)], "a", { type }));
    return data;
  }

  it("accepts only allowed types within the size limit", () => {
    expect(file(form("application/pdf", 10), "file", "document")?.extension).toBe("pdf");
    expect(file(form("application/pdf", 10), "file", "photo")).toBeNull();
    expect(file(form("text/html", 10), "file", "document")).toBeNull();
    expect(file(form("image/png", 0), "file", "photo")).toBeNull();
    expect(file(form("image/png", 6 * 1024 * 1024), "file", "photo")).toBeNull();
  });
});
