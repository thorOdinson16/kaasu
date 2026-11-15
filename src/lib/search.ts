import { communities } from "@/data/communities";
import { companies } from "@/data/companies";
import { instruments } from "@/data/instruments";
import { news } from "@/data/news";
import { users } from "@/data/users";
import type { Post } from "@/lib/types";

export const SEARCH_TYPES = [
  "all",
  "companies",
  "communities",
  "discussions",
  "news",
  "contributors",
  "markets",
] as const;
export type SearchType = (typeof SEARCH_TYPES)[number];

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Token match: every query word must appear somewhere in the haystack. */
function matches(q: string, ...fields: (string | undefined)[]) {
  const words = norm(q).split(" ").filter(Boolean);
  if (!words.length) return false;
  const hay = norm(fields.filter(Boolean).join(" "));
  const compact = hay.replace(/ /g, "");
  return words.every((w) => hay.includes(w) || compact.includes(w));
}

/** Loose match for discussions/news: most words must appear (handles "HDFC Bank results"). */
function loose(q: string, ...fields: (string | undefined)[]) {
  const words = norm(q)
    .split(" ")
    .filter((w) => w.length > 1);
  if (!words.length) return false;
  const hay = norm(fields.filter(Boolean).join(" "));
  const compact = hay.replace(/ /g, "");
  const hits = words.filter((w) => hay.includes(w) || compact.includes(w)).length;
  return hits >= Math.max(1, Math.ceil(words.length * 0.6));
}

const SYNONYMS: Record<string, string> = {
  "federal reserve": "FederalReserve fed us interest rates",
  fed: "FederalReserve",
  "rbi interest rates": "RBI InterestRates repo",
  "gold prices": "gold",
};

export function runSearch(q: string, posts: Post[]) {
  const raw = q.trim();
  const expanded = SYNONYMS[raw.toLowerCase()] ? `${raw} ${SYNONYMS[raw.toLowerCase()]}` : raw;
  const any = (fn: (term: string) => boolean) =>
    fn(raw) || (expanded !== raw && fn(SYNONYMS[raw.toLowerCase()] ?? ""));
  return {
    companies: companies.filter((c) => any((t) => matches(t, c.name, c.symbol, c.sector))),
    markets: instruments.filter((i) => any((t) => matches(t, i.name, i.symbol, i.tag, i.kind))),
    communities: communities.filter((c) => any((t) => matches(t, c.name, c.handle, c.description))),
    discussions: posts.filter((p) =>
      any((t) => loose(t, p.title, p.body, p.tags.join(" "), p.companies.join(" "), p.community)),
    ),
    news: news.filter((n) =>
      any((t) => loose(t, n.headline, n.summary, n.category, n.companies.join(" "))),
    ),
    contributors: users.filter((u) =>
      any((t) => matches(t, u.username, u.displayName, u.interests.join(" "))),
    ),
  };
}

export const EXAMPLE_SEARCHES = [
  "Reliance Industries",
  "HDFC Bank results",
  "NIFTY 50",
  "Gold prices",
  "RBI interest rates",
  "US Federal Reserve",
];
