import { companyBySymbol } from "@/data/companies";

/** Distinct usernames written as @name (3-24 chars, the same shape the users table allows). */
export function extractMentions(text: string, max = 10): string[] {
  const found = new Map<string, string>();
  for (const m of text.matchAll(/(?<![A-Za-z0-9_@])@([A-Za-z0-9_-]{3,24})(?![A-Za-z0-9_-])/g)) {
    const name = m[1] as string;
    if (!found.has(name.toLowerCase())) found.set(name.toLowerCase(), name);
    if (found.size >= max) break;
  }
  return [...found.values()];
}

/** Known company symbols written as $SYMBOL, so a post lands in that stock's discussion. */
export function extractTickers(text: string, max = 10): string[] {
  const found = new Set<string>();
  for (const m of text.matchAll(/(?<![A-Za-z0-9$])\$([A-Za-z][A-Za-z0-9&-]{1,19})\b/g)) {
    const c = companyBySymbol((m[1] as string).toUpperCase());
    if (c) found.add(c.symbol);
    if (found.size >= max) break;
  }
  return [...found];
}
