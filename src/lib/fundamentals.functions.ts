import { createServerFn } from "@tanstack/react-start";

import { companies } from "@/data/companies";

/*
 * Company fundamentals from Yahoo Finance's quoteSummary endpoint, fetched server-side.
 * Needs a cookie + crumb pair, which we fetch once and reuse. Unofficial and unlicensed:
 * prototype use only — swap for a licensed fundamentals provider before launch.
 */

export interface Fundamentals {
  /** all money values in ₹ crore */
  marketCapCr: number | null;
  revenueCr: number | null;
  netProfitCr: number | null;
  pe: number | null;
  pb: number | null;
  eps: number | null;
  /** percent, e.g. 1.99 */
  divYield: number | null;
  description: string | null;
  sector: string | null;
  quarterly: { quarter: string; revenue: number; profit: number }[];
}

const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; KaasuPrototype/0.1)" };
const CRORE = 1e7;
const TTL = 6 * 3_600_000;

let session: { cookie: string; crumb: string } | undefined;
const cache = new Map<string, { at: number; data: Fundamentals }>();

async function getSession(force = false) {
  if (session && !force) return session;
  const res = await fetch("https://fc.yahoo.com", {
    headers: HEADERS,
    redirect: "manual",
    signal: AbortSignal.timeout(8000),
  });
  const cookie = res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
  const crumbRes = await fetch("https://query1.finance.yahoo.com/v1/test/getcrumb", {
    headers: { ...HEADERS, Cookie: cookie },
    signal: AbortSignal.timeout(8000),
  });
  const crumb = (await crumbRes.text()).trim();
  if (!crumbRes.ok || !crumb || crumb.includes("<")) throw new Error("Yahoo crumb unavailable");
  session = { cookie, crumb };
  return session;
}

interface Raw {
  raw?: number;
  fmt?: string;
}
interface Summary {
  price?: { marketCap?: Raw };
  summaryDetail?: { trailingPE?: Raw; dividendYield?: Raw };
  defaultKeyStatistics?: { priceToBook?: Raw; trailingEps?: Raw; netIncomeToCommon?: Raw };
  financialData?: { totalRevenue?: Raw };
  assetProfile?: { longBusinessSummary?: string; sector?: string };
  incomeStatementHistoryQuarterly?: {
    incomeStatementHistory?: { endDate?: Raw; totalRevenue?: Raw; netIncome?: Raw }[];
  };
}

async function fetchSummary(symbol: string, retry = true): Promise<Summary> {
  const s = await getSession();
  const modules = [
    "price",
    "summaryDetail",
    "defaultKeyStatistics",
    "financialData",
    "assetProfile",
    "incomeStatementHistoryQuarterly",
  ].join(",");
  const res = await fetch(
    `https://query1.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(symbol)}?modules=${modules}&crumb=${encodeURIComponent(s.crumb)}`,
    { headers: { ...HEADERS, Cookie: s.cookie }, signal: AbortSignal.timeout(10000) },
  );
  if ((res.status === 401 || res.status === 403) && retry) {
    await getSession(true);
    return fetchSummary(symbol, false);
  }
  if (!res.ok) throw new Error(`Yahoo ${res.status} for ${symbol}`);
  const json = (await res.json()) as { quoteSummary?: { result?: Summary[] | null } };
  const r = json.quoteSummary?.result?.[0];
  if (!r) throw new Error(`No fundamentals for ${symbol}`);
  return r;
}

const cr = (v?: number) => (typeof v === "number" ? v / CRORE : null);
const num = (v?: number) => (typeof v === "number" ? v : null);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function shape(r: Summary): Fundamentals {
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

export const getFundamentals = createServerFn({ method: "GET" })
  .inputValidator((d: { symbol: string }) => d)
  .handler(async ({ data }): Promise<Fundamentals | null> => {
    // Only known companies — this is not an open proxy.
    if (!companies.some((c) => c.symbol === data.symbol)) return null;
    const hit = cache.get(data.symbol);
    if (hit && Date.now() - hit.at < TTL) return hit.data;
    try {
      const out = shape(await fetchSummary(`${data.symbol}.NS`));
      cache.set(data.symbol, { at: Date.now(), data: out });
      return out;
    } catch {
      return null;
    }
  });
