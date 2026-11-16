import type { MarketDataProvider } from "./provider";
import { YahooProvider } from "./yahoo";

/** A provider with no data: every feature falls back to clearly labelled demo content. */
export const noProvider: MarketDataProvider = {
  name: "none",
  quotes: async () => ({}),
  history: async () => [],
  fundamentals: async () => null,
  news: async () => [],
};

let current: MarketDataProvider | undefined;

/**
 * The active provider, chosen by MARKET_DATA_PROVIDER ("yahoo" by default, or "none").
 * To add a licensed provider: implement MarketDataProvider and add it here.
 */
export function getProvider(): MarketDataProvider {
  if (current) return current;
  const choice = (process.env["MARKET_DATA_PROVIDER"] ?? "yahoo").toLowerCase();
  switch (choice) {
    case "none":
      current = noProvider;
      break;
    case "yahoo":
      current = new YahooProvider();
      break;
    default:
      throw new Error(`Unknown MARKET_DATA_PROVIDER "${choice}". Use "yahoo" or "none".`);
  }
  return current;
}

/** Test hook: install a provider (or reset with undefined). */
export function setProvider(p: MarketDataProvider | undefined) {
  current = p;
}
