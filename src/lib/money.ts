// Money is stored as a whole number of the currency's smallest unit.
export function decimalsFor(currency: string): number {
  return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions()
    .maximumFractionDigits!;
}

// Returns null for anything that is not a plain non-negative amount.
export function parseMoney(text: string, currency: string): number | null {
  const decimals = decimalsFor(currency);
  const match = /^(\d{1,9})(?:\.(\d*))?$/.exec(text.trim());
  if (!match) return null;
  const [, whole, fraction = ""] = match;
  if (fraction.length > decimals) return null;
  return Number(whole + fraction.padEnd(decimals, "0"));
}

export function toAmount(minor: number, currency: string): string {
  const decimals = decimalsFor(currency);
  return (minor / 10 ** decimals).toFixed(decimals);
}

export function formatMoney(minor: number, currency: string): string {
  return new Intl.NumberFormat("en", { style: "currency", currency }).format(
    minor / 10 ** decimalsFor(currency),
  );
}
