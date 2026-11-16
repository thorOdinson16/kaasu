import type { Candle, Timeframe } from "./series";

/* Provider-neutral market data shapes shared by the server and the client. */

export type { Candle, Timeframe };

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

export interface Headline {
  id: string;
  title: string;
  publisher: string;
  link: string;
  /** epoch ms */
  publishedAt: number;
}
