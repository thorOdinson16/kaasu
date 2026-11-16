import type { Candle, Fundamentals, Headline, Quote, Timeframe } from "@/lib/market-types";

/**
 * A source of market data. Kaasu depends only on this interface, so replacing Yahoo with a
 * licensed provider means writing one adapter and selecting it with MARKET_DATA_PROVIDER.
 *
 * Every method must degrade gracefully: return empty results rather than throwing, because the
 * UI falls back to clearly labelled demo data when a provider has nothing.
 *
 * Keys are Kaasu's own: `c:<SYMBOL>` for companies and `i:<id>` for instruments. The adapter
 * maps them to its provider's symbols.
 */
export interface MarketDataProvider {
  /** short identifier shown in logs, e.g. "yahoo" */
  readonly name: string;
  /** latest quote per key; missing keys simply aren't returned */
  quotes(): Promise<Record<string, Quote>>;
  /** OHLCV candles for the timeframe, oldest first; empty if unavailable */
  history(key: string, tf: Timeframe): Promise<Candle[]>;
  /** company fundamentals, or null if unavailable */
  fundamentals(symbol: string): Promise<Fundamentals | null>;
  /** recent headlines about a company (`c:SYM`), instrument (`i:id`) or `market` */
  news(key: string): Promise<Headline[]>;
}
