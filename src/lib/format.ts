export function fmtPrice(n: number, digits = 2): string {
  return n.toLocaleString("en-IN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

/** Price with the right currency symbol: $ for USD-quoted, ₹ for INR pairs, % for yields, none for index points. */
export function fmtInstrument(i: { id: string; price: number; unit?: string | undefined }): string {
  const p = fmtPrice(i.price);
  if (i.unit === "%") return `${p}%`;
  if (i.unit?.startsWith("$")) return `$${p}`;
  if (i.id === "usdinr" || i.id === "eurinr") return `₹${p}`;
  return p;
}

/** Trailing unit such as "/oz" or "/bbl" for commodities quoted per unit. */
export function unitSuffix(unit?: string): string {
  const s = unit?.split("/")[1];
  return s ? `/${s}` : "";
}

export function fmtPct(n: number): string {
  return `${n >= 0 ? "+" : ""}${n.toFixed(2)}%`;
}

export function fmtCompact(n: number): string {
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

export const trendClass = (n: number) => (n >= 0 ? "text-up" : "text-down");

/** ₹ crore amounts: 1,234 → "₹1,234 Cr", 198,765 → "₹1.99L Cr" (lakh crore). */
export function fmtCr(n: number): string {
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(2)}L Cr`;
  return `₹${Math.round(n).toLocaleString("en-IN")} Cr`;
}
