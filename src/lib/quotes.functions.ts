import { createServerFn } from "@tanstack/react-start";

import { YAHOO_SYMBOLS } from "./quote-map";
import { labelFor, TIMEFRAMES, type Candle, type Timeframe } from "./series";

/*
 * Delayed market data from Yahoo Finance's public chart endpoint, fetched server-side so the
 * browser never calls Yahoo (CORS, and the client can't choose arbitrary symbols).
 *
 * This is an unofficial, unlicensed endpoint: fine for a prototype, NOT for production or
 * redistribution. Swap this file for a licensed provider before launch.
 */

export interface Quote {
  price: number;
  changePct: number;
  high52?: number | undefined;
  low52?: number | undefined;
  /** intraday closes, for sparklines */
  spark: number[];
  /** epoch ms of the last trade */
  asOf: number;
  currency: string;
}

const BASE = "https://query1.finance.yahoo.com/v8/finance/chart/";
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; KaasuPrototype/0.1)" };

interface YahooResult {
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

async function fetchChart(symbol: string, range: string, interval: string): Promise<YahooResult> {
  const res = await fetch(
    `${BASE}${encodeURIComponent(symbol)}?range=${range}&interval=${interval}`,
    { headers: HEADERS, signal: AbortSignal.timeout(8000) },
  );
  if (!res.ok) throw new Error(`Yahoo ${res.status} for ${symbol}`);
  const json = (await res.json()) as { chart?: { result?: YahooResult[] | null } };
  const result = json.chart?.result?.[0];
  if (!result) throw new Error(`No data for ${symbol}`);
  return result;
}

function toQuote(r: YahooResult): Quote | null {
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

const QUOTE_TTL = 60_000;
const HISTORY_TTL = 5 * 60_000;
let quoteCache: { at: number; data: Record<string, Quote> } | undefined;
const historyCache = new Map<string, { at: number; data: Candle[] }>();

export const getQuotes = createServerFn({ method: "GET" }).handler(async () => {
  if (quoteCache && Date.now() - quoteCache.at < QUOTE_TTL) return quoteCache.data;
  const entries = await Promise.allSettled(
    Object.entries(YAHOO_SYMBOLS).map(async ([key, symbol]) => {
      const q = toQuote(await fetchChart(symbol, "1d", "15m"));
      return q ? ([key, q] as const) : null;
    }),
  );
  const data: Record<string, Quote> = {};
  for (const e of entries) if (e.status === "fulfilled" && e.value) data[e.value[0]] = e.value[1];
  // Don't cache a total failure — retry on the next request.
  if (Object.keys(data).length > 0) quoteCache = { at: Date.now(), data };
  return data;
});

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

export const getHistory = createServerFn({ method: "GET" })
  .inputValidator((d: { key: string; tf: string }) => d)
  .handler(async ({ data }): Promise<Candle[]> => {
    const symbol = YAHOO_SYMBOLS[data.key];
    const tf = TIMEFRAMES.find((t) => t === data.tf);
    if (!symbol || !tf) return [];
    const cacheKey = `${data.key}:${tf}`;
    const hit = historyCache.get(cacheKey);
    if (hit && Date.now() - hit.at < HISTORY_TTL) return hit.data;
    try {
      const [range, interval] = RANGES[tf];
      const r = await fetchChart(symbol, range, interval);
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
      historyCache.set(cacheKey, { at: Date.now(), data: out });
      return out;
    } catch {
      return [];
    }
  });
