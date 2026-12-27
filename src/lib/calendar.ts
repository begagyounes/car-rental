// Calendar days are written YYYY-MM-DD and read in the branch's time zone.
export function localDay(instant: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

export function parseMonth(value: unknown, fallback: string): string {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : fallback;
}

export function shiftMonth(month: string, by: number): string {
  const [year, index] = month.split("-").map(Number);
  return new Date(Date.UTC(year, index - 1 + by, 1)).toISOString().slice(0, 7);
}

// The days of a month, with how many empty cells precede the first (Monday first).
export function monthGrid(month: string) {
  const [year, index] = month.split("-").map(Number);
  const first = new Date(Date.UTC(year, index - 1, 1));
  const count = new Date(Date.UTC(year, index, 0)).getUTCDate();
  return {
    leading: (first.getUTCDay() + 6) % 7,
    days: Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`),
  };
}

export type Block = { starts_at: string; ends_at: string };

export function isBlocked(day: string, blocks: Block[], timeZone: string): boolean {
  return blocks.some(
    (block) =>
      localDay(new Date(block.starts_at), timeZone) <= day &&
      day <= localDay(new Date(new Date(block.ends_at).getTime() - 1), timeZone),
  );
}
