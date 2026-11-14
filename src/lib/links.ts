import { companyBySymbol } from "@/data/companies";
import { instrumentByTag } from "@/data/instruments";

export type TagTarget =
  | { kind: "stock"; symbol: string }
  | { kind: "instrument"; id: string }
  | { kind: "search"; q: string };

export function tagTarget(tag: string): TagTarget {
  const c = companyBySymbol(tag);
  if (c) return { kind: "stock", symbol: c.symbol };
  const i = instrumentByTag(tag);
  if (i) return { kind: "instrument", id: i.id };
  return { kind: "search", q: tag };
}

export async function copyLink(path: string) {
  const url = `${window.location.origin}${path}`;
  try {
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    return false;
  }
}
