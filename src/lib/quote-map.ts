import { companies } from "@/data/companies";

/**
 * Maps Kaasu entities to Yahoo Finance symbols. Keys are `c:<SYMBOL>` for companies and
 * `i:<id>` for instruments. Anything not listed keeps its illustrative demo price.
 */
const INSTRUMENT_SYMBOLS: Record<string, string> = {
  nifty50: "^NSEI",
  sensex: "^BSESN",
  banknifty: "^NSEBANK",
  niftyit: "^CNXIT",
  nasdaq: "^IXIC",
  sp500: "^GSPC",
  nikkei: "^N225",
  gold: "GC=F",
  silver: "SI=F",
  crude: "BZ=F",
  natgas: "NG=F",
  usdinr: "INR=X",
  eurinr: "EURINR=X",
  dxy: "DX-Y.NYB",
  us10y: "^TNX",
  btc: "BTC-USD",
  eth: "ETH-USD",
};

export const YAHOO_SYMBOLS: Record<string, string> = {
  ...Object.fromEntries(companies.map((c) => [`c:${c.symbol}`, `${c.symbol}.NS`])),
  ...Object.fromEntries(Object.entries(INSTRUMENT_SYMBOLS).map(([id, s]) => [`i:${id}`, s])),
};

export const companyKey = (symbol: string) => `c:${symbol}`;
export const instrumentKey = (id: string) => `i:${id}`;
