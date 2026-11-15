import { createServerFn } from "@tanstack/react-start";

import { companies } from "@/data/companies";
import { instruments } from "@/data/instruments";

/*
 * Real headlines from Yahoo Finance's search endpoint. We only keep what's needed to attribute
 * and link out: title, publisher, link and time. We never copy article bodies.
 * Unofficial source — prototype use only.
 */

export interface Headline {
  id: string;
  title: string;
  publisher: string;
  link: string;
  /** epoch ms */
  publishedAt: number;
}

const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; KaasuPrototype/0.1)" };
const TTL = 10 * 60_000;
const cache = new Map<string, { at: number; data: Headline[] }>();

const INSTRUMENT_QUERIES: Record<string, string> = {
  nifty50: "Nifty",
  sensex: "Sensex India",
  banknifty: "Bank Nifty",
  niftyit: "Nifty IT",
  nasdaq: "Nasdaq",
  sp500: "S&P 500",
  nikkei: "Nikkei",
  gold: "gold price",
  silver: "silver price",
  crude: "crude oil",
  natgas: "natural gas",
  usdinr: "rupee dollar",
  eurinr: "euro rupee",
  dxy: "dollar index",
  in10y: "India bond yield",
  us10y: "Treasury yields",
  btc: "bitcoin",
  eth: "ethereum",
};

/** Resolves a key to search queries and an optional relevance filter. */
function plan(key: string): {
  queries: string[];
  relevant?: (h: Headline, tickers: string[]) => boolean;
} {
  if (key === "market") return { queries: ["Nifty", "India stocks", "Indian equities"] };
  if (key.startsWith("c:")) {
    const c = companies.find((x) => x.symbol === key.slice(2));
    if (!c) return { queries: [] };
    const first = c.name.split(/\s+/)[0]?.toLowerCase() ?? "";
    return {
      queries: [c.name, `${c.name} India`, `${c.symbol}.NS`],
      relevant: (h, tickers) =>
        h.title.toLowerCase().includes(first) ||
        tickers.some((t) => t.toUpperCase().startsWith(c.symbol)),
    };
  }
  if (key.startsWith("i:")) {
    const i = instruments.find((x) => x.id === key.slice(2));
    const q = i && INSTRUMENT_QUERIES[i.id];
    return q ? { queries: [q] } : { queries: [] };
  }
  return { queries: [] };
}

interface YahooNews {
  uuid?: string;
  title?: string;
  publisher?: string;
  link?: string;
  providerPublishTime?: number;
  relatedTickers?: string[];
}

async function search(q: string): Promise<YahooNews[]> {
  const res = await fetch(
    `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&newsCount=8&quotesCount=0`,
    { headers: HEADERS, signal: AbortSignal.timeout(8000) },
  );
  if (!res.ok) return [];
  const json = (await res.json()) as { news?: YahooNews[] };
  return json.news ?? [];
}

export const getNews = createServerFn({ method: "GET" })
  .inputValidator((d: { key: string }) => d)
  .handler(async ({ data }): Promise<Headline[]> => {
    const hit = cache.get(data.key);
    if (hit && Date.now() - hit.at < TTL) return hit.data;
    const { queries, relevant } = plan(data.key);
    if (queries.length === 0) return [];
    const results = await Promise.allSettled(queries.map(search));
    const seen = new Set<string>();
    const out: Headline[] = [];
    for (const r of results) {
      if (r.status !== "fulfilled") continue;
      for (const n of r.value) {
        if (!n.uuid || !n.title || !n.link || !n.publisher || !n.providerPublishTime) continue;
        if (!n.link.startsWith("https://") || seen.has(n.uuid)) continue;
        const h: Headline = {
          id: n.uuid,
          title: n.title,
          publisher: n.publisher,
          link: n.link,
          publishedAt: n.providerPublishTime * 1000,
        };
        if (relevant && !relevant(h, n.relatedTickers ?? [])) continue;
        seen.add(n.uuid);
        out.push(h);
      }
    }
    out.sort((a, b) => b.publishedAt - a.publishedAt);
    const top = out.slice(0, 8);
    if (top.length > 0) cache.set(data.key, { at: Date.now(), data: top });
    return top;
  });
