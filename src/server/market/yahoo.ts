import { companies } from "@/data/companies";
import { instruments } from "@/data/instruments";
import type { Candle, Fundamentals, Headline, Quote, Timeframe } from "@/lib/market-types";
import { YAHOO_SYMBOLS } from "@/lib/quote-map";
import { labelFor, TIMEFRAMES } from "@/lib/series";

import { TtlCache } from "./cache";
import type { MarketDataProvider } from "./provider";

/*
 * Yahoo Finance adapter. Uses unofficial, unlicensed endpoints: fine for a prototype, NOT for
 * production or redistribution. Replace with a licensed provider before launch.
 */

const CHART = "https://query1.finance.yahoo.com/v8/finance/chart/";
const SUMMARY = "https://query1.finance.yahoo.com/v10/finance/quoteSummary/";
const SEARCH = "https://query1.finance.yahoo.com/v1/finance/search";
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; KaasuPrototype/0.1)" };
const CRORE = 1e7;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// ── raw shapes ───────────────────────────────────────────────────────────────────────────
export interface YahooChart {
  meta: {
    regularMarketPrice?: number;
    chartPreviousClose?: number;
    previousClose?: number;
    regularMarketTime?: number;
    fiftyTwoWeekHigh?: number;
    fiftyTwoWeekLow?: number;
    currency?: string;
  };
  timestamp?: number[];
  indicators?: {
    quote?: {
      open?: (number | null)[];
      high?: (number | null)[];
      low?: (number | null)[];
      close?: (number | null)[];
      volume?: (number | null)[];
    }[];
  };
}

interface Raw {
  raw?: number;
}
export interface YahooSummary {
  price?: { marketCap?: Raw };
  summaryDetail?: { trailingPE?: Raw; dividendYield?: Raw };
  defaultKeyStatistics?: { priceToBook?: Raw; trailingEps?: Raw; netIncomeToCommon?: Raw };
  financialData?: { totalRevenue?: Raw };
  assetProfile?: { longBusinessSummary?: string; sector?: string };
  incomeStatementHistoryQuarterly?: {
    incomeStatementHistory?: { endDate?: Raw; totalRevenue?: Raw; netIncome?: Raw }[];
  };
}

export interface YahooNews {
  uuid?: string;
  title?: string;
  publisher?: string;
  link?: string;
  providerPublishTime?: number;
  relatedTickers?: string[];
}

// ── pure parsers (tested without the network) ────────────────────────────────────────────
export function parseQuote(r: YahooChart): Quote | null {
  const price = r.meta.regularMarketPrice;
  const prev = r.meta.chartPreviousClose ?? r.meta.previousClose;
  if (typeof price !== "number" || typeof prev !== "number" || prev === 0) return null;
  const closes = (r.indicators?.quote?.[0]?.close ?? []).filter(
    (v): v is number => typeof v === "number",
  );
  return {
    price,
    changePct: ((price - prev) / prev) * 100,
    high52: r.meta.fiftyTwoWeekHigh,
    low52: r.meta.fiftyTwoWeekLow,
    spark: closes,
    asOf: (r.meta.regularMarketTime ?? 0) * 1000,
    currency: r.meta.currency ?? "",
  };
}

export function parseCandles(r: YahooChart, tf: Timeframe): Candle[] {
  const q = r.indicators?.quote?.[0];
  const out: Candle[] = [];
  (r.timestamp ?? []).forEach((ts, i) => {
    const open = q?.open?.[i];
    const high = q?.high?.[i];
    const low = q?.low?.[i];
    const close = q?.close?.[i];
    if (
      typeof open !== "number" ||
      typeof high !== "number" ||
      typeof low !== "number" ||
      typeof close !== "number"
    )
      return;
    out.push({
      t: ts * 1000,
      label: labelFor(ts * 1000, tf),
      open,
      high,
      low,
      close,
      volume: q?.volume?.[i] ?? 0,
    });
  });
  return out;
}

const cr = (v?: number) => (typeof v === "number" ? v / CRORE : null);
const num = (v?: number) => (typeof v === "number" ? v : null);

export function parseFundamentals(r: YahooSummary): Fundamentals {
  const quarterly = (r.incomeStatementHistoryQuarterly?.incomeStatementHistory ?? [])
    .flatMap((q) => {
      const end = q.endDate?.raw;
      const revenue = cr(q.totalRevenue?.raw);
      const profit = cr(q.netIncome?.raw);
      if (typeof end !== "number" || revenue === null || profit === null) return [];
      const d = new Date(end * 1000);
      return [
        {
          t: end,
          quarter: `${MONTHS[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(2)}`,
          revenue: Math.round(revenue),
          profit: Math.round(profit),
        },
      ];
    })
    .sort((a, b) => a.t - b.t)
    .map(({ quarter, revenue, profit }) => ({ quarter, revenue, profit }));
  const dy = r.summaryDetail?.dividendYield?.raw;
  return {
    marketCapCr: cr(r.price?.marketCap?.raw),
    revenueCr: cr(r.financialData?.totalRevenue?.raw),
    netProfitCr: cr(r.defaultKeyStatistics?.netIncomeToCommon?.raw),
    pe: num(r.summaryDetail?.trailingPE?.raw),
    pb: num(r.defaultKeyStatistics?.priceToBook?.raw),
    eps: num(r.defaultKeyStatistics?.trailingEps?.raw),
    divYield: typeof dy === "number" ? dy * 100 : null,
    description: r.assetProfile?.longBusinessSummary ?? null,
    sector: r.assetProfile?.sector ?? null,
    quarterly,
  };
}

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

/** What to search for a key, and an optional relevance filter for noisy results. */
export function newsPlan(key: string): {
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

export function pickHeadlines(
  batches: YahooNews[][],
  relevant?: (h: Headline, tickers: string[]) => boolean,
  limit = 8,
): Headline[] {
  const seen = new Set<string>();
  const out: Headline[] = [];
  for (const batch of batches) {
    for (const n of batch) {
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
  return out.sort((a, b) => b.publishedAt - a.publishedAt).slice(0, limit);
}

// ── the provider ─────────────────────────────────────────────────────────────────────────
const RANGES: Record<Timeframe, [string, string]> = {
  "1D": ["1d", "5m"],
  "1W": ["5d", "30m"],
  "1M": ["1mo", "1d"],
  "3M": ["3mo", "1d"],
  "6M": ["6mo", "1d"],
  "1Y": ["1y", "1d"],
  "5Y": ["5y", "1wk"],
  MAX: ["max", "1mo"],
};

type Fetch = typeof fetch;

export class YahooProvider implements MarketDataProvider {
  readonly name = "yahoo";
  private session: { cookie: string; crumb: string } | undefined;
  private readonly quoteCache = new TtlCache<Record<string, Quote>>(60_000);
  private readonly historyCache = new TtlCache<Candle[]>(5 * 60_000);
  private readonly fundCache = new TtlCache<Fundamentals | null>(6 * 3_600_000);
  private readonly newsCache = new TtlCache<Headline[]>(10 * 60_000);

  constructor(private readonly fetchImpl: Fetch = (...args) => fetch(...args)) {}

  private get(url: string, headers: Record<string, string> = {}, timeoutMs = 8000) {
    return this.fetchImpl(url, {
      headers: { ...HEADERS, ...headers },
      signal: AbortSignal.timeout(timeoutMs),
    });
  }

  private async chart(symbol: string, range: string, interval: string): Promise<YahooChart> {
    const res = await this.get(
      `${CHART}${encodeURIComponent(symbol)}?range=${range}&interval=${interval}`,
    );
    if (!res.ok) throw new Error(`Yahoo ${res.status} for ${symbol}`);
    const json = (await res.json()) as { chart?: { result?: YahooChart[] | null } };
    const result = json.chart?.result?.[0];
    if (!result) throw new Error(`No data for ${symbol}`);
    return result;
  }

  quotes() {
    return this.quoteCache.get(
      "all",
      async () => {
        const settled = await Promise.allSettled(
          Object.entries(YAHOO_SYMBOLS).map(async ([key, symbol]) => {
            const q = parseQuote(await this.chart(symbol, "1d", "15m"));
            return q ? ([key, q] as const) : null;
          }),
        );
        const data: Record<string, Quote> = {};
        for (const s of settled)
          if (s.status === "fulfilled" && s.value) data[s.value[0]] = s.value[1];
        return data;
      },
      (d) => Object.keys(d).length > 0,
    );
  }

  async history(key: string, tf: Timeframe): Promise<Candle[]> {
    const symbol = YAHOO_SYMBOLS[key];
    if (!symbol || !TIMEFRAMES.includes(tf)) return [];
    try {
      return await this.historyCache.get(
        `${key}:${tf}`,
        async () => {
          const [range, interval] = RANGES[tf];
          return parseCandles(await this.chart(symbol, range, interval), tf);
        },
        (c) => c.length > 0,
      );
    } catch {
      return [];
    }
  }

  private async getSession(force = false) {
    if (this.session && !force) return this.session;
    const res = await this.fetchImpl("https://fc.yahoo.com", {
      headers: HEADERS,
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
    });
    const cookie = res.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");
    const crumbRes = await this.get("https://query1.finance.yahoo.com/v1/test/getcrumb", {
      Cookie: cookie,
    });
    const crumb = (await crumbRes.text()).trim();
    if (!crumbRes.ok || !crumb || crumb.includes("<")) throw new Error("Yahoo crumb unavailable");
    this.session = { cookie, crumb };
    return this.session;
  }

  private async summary(symbol: string, retry = true): Promise<YahooSummary> {
    const s = await this.getSession();
    const modules = [
      "price",
      "summaryDetail",
      "defaultKeyStatistics",
      "financialData",
      "assetProfile",
      "incomeStatementHistoryQuarterly",
    ].join(",");
    const res = await this.get(
      `${SUMMARY}${encodeURIComponent(symbol)}?modules=${modules}&crumb=${encodeURIComponent(s.crumb)}`,
      { Cookie: s.cookie },
      10000,
    );
    if ((res.status === 401 || res.status === 403) && retry) {
      await this.getSession(true);
      return this.summary(symbol, false);
    }
    if (!res.ok) throw new Error(`Yahoo ${res.status} for ${symbol}`);
    const json = (await res.json()) as { quoteSummary?: { result?: YahooSummary[] | null } };
    const r = json.quoteSummary?.result?.[0];
    if (!r) throw new Error(`No fundamentals for ${symbol}`);
    return r;
  }

  async fundamentals(symbol: string): Promise<Fundamentals | null> {
    if (!companies.some((c) => c.symbol === symbol)) return null;
    try {
      return await this.fundCache.get(
        symbol,
        async () => parseFundamentals(await this.summary(`${symbol}.NS`)),
        (f) => f !== null,
      );
    } catch {
      return null;
    }
  }

  private async search(q: string): Promise<YahooNews[]> {
    const res = await this.get(`${SEARCH}?q=${encodeURIComponent(q)}&newsCount=8&quotesCount=0`);
    if (!res.ok) return [];
    const json = (await res.json()) as { news?: YahooNews[] };
    return json.news ?? [];
  }

  async news(key: string): Promise<Headline[]> {
    const { queries, relevant } = newsPlan(key);
    if (queries.length === 0) return [];
    try {
      return await this.newsCache.get(
        key,
        async () => {
          const settled = await Promise.allSettled(queries.map((q) => this.search(q)));
          const batches = settled.flatMap((s) => (s.status === "fulfilled" ? [s.value] : []));
          return pickHeadlines(batches, relevant);
        },
        (h) => h.length > 0,
      );
    } catch {
      return [];
    }
  }
}
