// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { YAHOO_SYMBOLS } from "@/lib/quote-map";
import * as V from "../validate";
import { TtlCache } from "./cache";
import { getProvider, noProvider, setProvider } from "./index";
import {
  newsPlan,
  parseCandles,
  parseFundamentals,
  parseQuote,
  pickHeadlines,
  YahooProvider,
  type YahooChart,
  type YahooSummary,
} from "./yahoo";

const chart = (
  over: Record<string, number | undefined> = {},
  closes: (number | null)[] = [1, 2, 3],
): YahooChart => ({
  meta: {
    regularMarketPrice: 25144.3,
    chartPreviousClose: 25255.1,
    regularMarketTime: 1_700_000_000,
    fiftyTwoWeekHigh: 26373.2,
    fiftyTwoWeekLow: 21000,
    currency: "INR",
    ...over,
  } as YahooChart["meta"],
  timestamp: closes.map((_, i) => 1_700_000_000 + i * 900),
  indicators: {
    quote: [
      {
        open: closes,
        high: closes.map((c) => (c === null ? null : c + 1)),
        low: closes.map((c) => (c === null ? null : c - 1)),
        close: closes,
        volume: closes.map(() => 100),
      },
    ],
  },
});

describe("TtlCache", () => {
  it("serves cached values within the TTL and reloads after it", async () => {
    let t = 0;
    const cache = new TtlCache<number>(1000, () => t);
    const load = vi.fn(async () => ++t);
    expect(await cache.get("k", load)).toBe(1);
    t = 500;
    expect(await cache.get("k", load)).toBe(1);
    expect(load).toHaveBeenCalledTimes(1);
    t = 1500;
    expect(await cache.get("k", load)).toBe(1501);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("shares one in-flight load between concurrent callers", async () => {
    const cache = new TtlCache<number>(1000);
    const load = vi.fn(() => new Promise<number>((r) => setTimeout(() => r(7), 10)));
    const results = await Promise.all([
      cache.get("k", load),
      cache.get("k", load),
      cache.get("k", load),
    ]);
    expect(results).toEqual([7, 7, 7]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("serves the stale value when a refresh fails, and throws if there is none", async () => {
    let t = 0;
    const cache = new TtlCache<string>(10, () => t);
    await expect(cache.get("k", async () => Promise.reject(new Error("down")))).rejects.toThrow(
      "down",
    );
    await cache.get("k", async () => "fresh");
    t = 100;
    expect(await cache.get("k", async () => Promise.reject(new Error("down")))).toBe("fresh");
  });

  it("doesn't cache results the caller rejects", async () => {
    const cache = new TtlCache<number[]>(1000);
    const load = vi.fn(async () => [] as number[]);
    await cache.get("k", load, (v) => v.length > 0);
    await cache.get("k", load, (v) => v.length > 0);
    expect(load).toHaveBeenCalledTimes(2);
  });
});

describe("provider selection", () => {
  afterEach(() => {
    setProvider(undefined);
    delete process.env["MARKET_DATA_PROVIDER"];
  });

  it("defaults to yahoo, supports none, and rejects unknown names", () => {
    expect(getProvider().name).toBe("yahoo");
    setProvider(undefined);
    process.env["MARKET_DATA_PROVIDER"] = "none";
    expect(getProvider()).toBe(noProvider);
    setProvider(undefined);
    process.env["MARKET_DATA_PROVIDER"] = "bloomberg";
    expect(() => getProvider()).toThrow(/Unknown MARKET_DATA_PROVIDER/);
  });

  it("the none provider returns empty results and never throws", async () => {
    expect(await noProvider.quotes()).toEqual({});
    expect(await noProvider.history("c:TCS", "1M")).toEqual([]);
    expect(await noProvider.fundamentals("TCS")).toBeNull();
    expect(await noProvider.news("market")).toEqual([]);
  });
});

describe("yahoo parsers", () => {
  it("computes change from the previous close and keeps the intraday closes", () => {
    const q = parseQuote(chart())!;
    expect(q.price).toBe(25144.3);
    expect(q.changePct).toBeCloseTo(-0.4386, 3);
    expect(q.spark).toEqual([1, 2, 3]);
    expect(q.asOf).toBe(1_700_000_000_000);
    expect(q.high52).toBe(26373.2);
  });

  it("rejects quotes without a usable price or previous close", () => {
    expect(parseQuote(chart({ regularMarketPrice: undefined }))).toBeNull();
    expect(
      parseQuote(chart({ chartPreviousClose: undefined, previousClose: undefined })),
    ).toBeNull();
    expect(parseQuote(chart({ chartPreviousClose: 0 }))).toBeNull();
    expect(
      parseQuote(chart({ chartPreviousClose: undefined, previousClose: 100 }, [5]))!.price,
    ).toBe(25144.3);
  });

  it("skips candles with missing values", () => {
    const candles = parseCandles(chart({}, [10, null, 12]), "1M");
    expect(candles).toHaveLength(2);
    expect(candles[0]).toMatchObject({ open: 10, high: 11, low: 9, close: 10, volume: 100 });
    expect(candles[0]!.t).toBe(1_700_000_000_000);
  });

  it("converts fundamentals to ₹ crore and orders quarters oldest first", () => {
    const summary: YahooSummary = {
      price: { marketCap: { raw: 8_710_545_473_536 } },
      summaryDetail: { trailingPE: { raw: 16.87 }, dividendYield: { raw: 0.0199 } },
      defaultKeyStatistics: {
        priceToBook: { raw: 7.32 },
        trailingEps: { raw: 142.66 },
        netIncomeToCommon: { raw: 516_080_009_216 },
      },
      financialData: { totalRevenue: { raw: 2_832_480_075_776 } },
      assetProfile: { longBusinessSummary: "An IT services company.", sector: "Technology" },
      incomeStatementHistoryQuarterly: {
        incomeStatementHistory: [
          {
            endDate: { raw: 1_790_000_000 },
            totalRevenue: { raw: 731_880_000_000 },
            netIncome: { raw: 138_840_000_000 },
          },
          {
            endDate: { raw: 1_770_000_000 },
            totalRevenue: { raw: 706_980_000_000 },
            netIncome: { raw: 137_180_000_000 },
          },
          {
            endDate: { raw: 1_780_000_000 },
            totalRevenue: { raw: null as never },
            netIncome: { raw: 1 },
          },
        ],
      },
    };
    const f = parseFundamentals(summary);
    expect(f.marketCapCr).toBeCloseTo(871_054.547, 2);
    expect(f.revenueCr).toBeCloseTo(283_248.0, 0);
    expect(f.divYield).toBeCloseTo(1.99, 5);
    expect(f.pe).toBe(16.87);
    expect(f.description).toBe("An IT services company.");
    expect(f.quarterly).toHaveLength(2); // the row without revenue is dropped
    expect(f.quarterly[0]!.revenue).toBe(70698);
    expect(f.quarterly[1]!.revenue).toBe(73188);
  });

  it("returns nulls for missing fundamentals instead of throwing", () => {
    const f = parseFundamentals({});
    expect(f).toMatchObject({ marketCapCr: null, pe: null, description: null, quarterly: [] });
  });
});

describe("headlines", () => {
  const n = (uuid: string, over: Record<string, unknown> = {}) => ({
    uuid,
    title: `Story ${uuid}`,
    publisher: "Wire",
    link: `https://example.com/${uuid}`,
    providerPublishTime: Number(uuid.replace(/\D/g, "")) || 1,
    ...over,
  });

  it("drops incomplete or non-https items, dedupes, sorts newest first and limits", () => {
    const out = pickHeadlines(
      [
        [
          n("a1"),
          n("a2"),
          n("bad", { link: "http://insecure.example" }),
          n("nope", { title: undefined }),
        ],
        [n("a2"), n("a3")],
      ],
      undefined,
      2,
    );
    expect(out.map((h) => h.id)).toEqual(["a3", "a2"]);
    expect(out[0]).toMatchObject({ publisher: "Wire", link: "https://example.com/a3" });
  });

  it("applies a relevance filter using titles and related tickers", () => {
    const { relevant } = newsPlan("c:RELIANCE");
    const out = pickHeadlines(
      [
        [
          n("r1", { title: "Reliance profit rises" }),
          n("r2", { title: "Unrelated market note", relatedTickers: ["RELIANCE.NS"] }),
          n("r3", { title: "Totally different company" }),
        ],
      ],
      relevant,
    );
    expect(out.map((h) => h.id).sort()).toEqual(["r1", "r2"]);
  });

  it("plans queries per key and ignores unknown ones", () => {
    expect(newsPlan("market").queries.length).toBeGreaterThan(0);
    expect(newsPlan("i:gold").queries).toEqual(["gold price"]);
    expect(newsPlan("i:nope").queries).toEqual([]);
    expect(newsPlan("c:NOPE").queries).toEqual([]);
    expect(newsPlan("whatever").queries).toEqual([]);
  });
});

describe("YahooProvider with a fake network", () => {
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

  it("quotes every mapped symbol and tolerates individual failures", async () => {
    const fake = vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      if (u.includes("INR%3DX") || u.includes("INR=X")) return json({}, 500);
      return json({ chart: { result: [chart()] } });
    });
    const p = new YahooProvider(fake as unknown as typeof fetch);
    const quotes = await p.quotes();
    expect(Object.keys(quotes).length).toBe(Object.keys(YAHOO_SYMBOLS).length - 2); // USDINR + EURINR failed
    expect(quotes["c:TCS"]?.price).toBe(25144.3);
    await p.quotes();
    expect(fake.mock.calls.length).toBe(Object.keys(YAHOO_SYMBOLS).length); // second call hit the cache
  });

  it("returns empty history for unknown keys and on network errors", async () => {
    const p = new YahooProvider((async () =>
      Promise.reject(new Error("offline"))) as unknown as typeof fetch);
    expect(await p.history("c:NOPE", "1M")).toEqual([]);
    expect(await p.history("c:TCS", "1M")).toEqual([]);
    expect(await p.quotes()).toEqual({});
  });

  it("reads history candles", async () => {
    const p = new YahooProvider((async () =>
      json({ chart: { result: [chart({}, [5, 6, 7])] } })) as unknown as typeof fetch);
    const candles = await p.history("c:TCS", "1M");
    expect(candles.map((c) => c.close)).toEqual([5, 6, 7]);
  });

  it("fetches fundamentals with a crumb and refreshes it once on a 401", async () => {
    let crumbs = 0;
    let summaryCalls = 0;
    const fake = vi.fn(async (url: string | URL | Request) => {
      const u = String(url);
      if (u.startsWith("https://fc.yahoo.com"))
        return new Response(null, { status: 404, headers: { "set-cookie": "A3=abc; Path=/" } });
      if (u.includes("getcrumb")) return new Response(`crumb${++crumbs}`);
      if (u.includes("quoteSummary")) {
        summaryCalls++;
        if (summaryCalls === 1) return new Response("unauthorized", { status: 401 });
        return json({ quoteSummary: { result: [{ price: { marketCap: { raw: 1e12 } } }] } });
      }
      return json({}, 404);
    });
    const p = new YahooProvider(fake as unknown as typeof fetch);
    const f = await p.fundamentals("TCS");
    expect(f?.marketCapCr).toBe(100000);
    expect(crumbs).toBe(2);
    expect(summaryCalls).toBe(2);
    expect(await p.fundamentals("NOT-A-COMPANY")).toBeNull();
  });

  it("returns null fundamentals when the crumb can't be obtained", async () => {
    const p = new YahooProvider((async (url: string | URL | Request) =>
      String(url).includes("getcrumb")
        ? new Response("<html>blocked</html>")
        : new Response(null)) as unknown as typeof fetch);
    expect(await p.fundamentals("TCS")).toBeNull();
  });

  it("searches headlines and filters them for the key", async () => {
    const p = new YahooProvider((async () =>
      json({
        news: [
          {
            uuid: "1",
            title: "Gold rallies",
            publisher: "Wire",
            link: "https://x.test/1",
            providerPublishTime: 5,
          },
          { uuid: "2", title: "No link", publisher: "Wire", providerPublishTime: 6 },
        ],
      })) as unknown as typeof fetch);
    const out = await p.news("i:gold");
    expect(out.map((h) => h.id)).toEqual(["1"]);
    expect(await p.news("garbage")).toEqual([]);
  });
});

describe("market key validators", () => {
  it("accepts known companies and instruments and 'market'", () => {
    expect(V.marketKeyOf("c:tcs".replace("tcs", "TCS"))).toBe("c:TCS");
    expect(V.marketKeyOf("i:gold")).toBe("i:gold");
    expect(V.parseNewsKey({ key: "market" }).key).toBe("market");
    expect(V.parseHistory({ key: "i:nifty50", tf: "1M" })).toEqual({ key: "i:nifty50", tf: "1M" });
  });

  it("rejects unknown keys, timeframes and symbols (no open proxy)", () => {
    expect(() => V.marketKeyOf("c:ZZZZ")).toThrow();
    expect(() => V.marketKeyOf("evil")).toThrow();
    expect(() => V.parseHistory({ key: "c:TCS", tf: "10Y" })).toThrow();
    expect(() => V.parseSymbolParam({ symbol: "../../etc" })).toThrow();
  });
});
