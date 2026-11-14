import type { Instrument } from "@/lib/types";

// ILLUSTRATIVE DEMO DATA. No live or delayed exchange feed is connected.
export const instruments: Instrument[] = [
  { id: "nifty50", symbol: "NIFTY 50", name: "NIFTY 50 Index", kind: "index", region: "India", price: 24318.4, changePct: 0.42, community: "indian-markets", tag: "NIFTY50", description: "Benchmark index of 50 large Indian companies listed on the NSE." },
  { id: "sensex", symbol: "SENSEX", name: "S&P BSE SENSEX", kind: "index", region: "India", price: 79942.1, changePct: 0.38, community: "indian-markets", tag: "SENSEX", description: "Benchmark index of 30 large companies listed on the BSE." },
  { id: "banknifty", symbol: "BANK NIFTY", name: "NIFTY Bank Index", kind: "index", region: "India", price: 51870.25, changePct: -0.21, community: "banking-finance", tag: "BANKNIFTY", description: "Index of the most liquid Indian banking stocks." },
  { id: "niftyit", symbol: "NIFTY IT", name: "NIFTY IT Index", kind: "index", region: "India", price: 38120.6, changePct: -0.74, community: "technology-stocks", tag: "NIFTYIT", description: "Index of Indian IT services companies." },
  { id: "nasdaq", symbol: "NASDAQ", name: "Nasdaq Composite", kind: "index", region: "Global", price: 18240.5, changePct: 0.86, community: "global-markets", tag: "NASDAQ", description: "US index heavily weighted towards technology companies." },
  { id: "sp500", symbol: "S&P 500", name: "S&P 500 Index", kind: "index", region: "Global", price: 5712.3, changePct: 0.51, community: "global-markets", tag: "SP500", description: "Index of 500 large US companies." },
  { id: "nikkei", symbol: "NIKKEI 225", name: "Nikkei 225", kind: "index", region: "Global", price: 38410.0, changePct: -0.33, community: "global-markets", tag: "NIKKEI", description: "Price-weighted index of 225 large Japanese companies." },
  { id: "gold", symbol: "GOLD", name: "Gold (per 10g)", kind: "commodity", region: "Global", price: 74250, changePct: 0.67, unit: "₹/10g", community: "commodities", tag: "GOLD", description: "Precious metal widely discussed as a store of value and portfolio diversifier." },
  { id: "silver", symbol: "SILVER", name: "Silver (per kg)", kind: "commodity", region: "Global", price: 88900, changePct: 1.12, unit: "₹/kg", community: "commodities", tag: "SILVER", description: "Precious and industrial metal with demand from jewellery, solar and electronics." },
  { id: "crude", symbol: "CRUDE OIL", name: "Crude Oil (Brent)", kind: "commodity", region: "Global", price: 78.42, changePct: -1.34, unit: "$/bbl", community: "commodities", tag: "CRUDEOIL", description: "Benchmark crude price; a key input cost for India as a major oil importer." },
  { id: "natgas", symbol: "NAT GAS", name: "Natural Gas", kind: "commodity", region: "Global", price: 2.86, changePct: 2.05, unit: "$/MMBtu", community: "commodities", tag: "NATGAS", description: "Energy commodity used in power generation, fertiliser and city gas." },
  { id: "usdinr", symbol: "USD/INR", name: "US Dollar / Indian Rupee", kind: "forex", region: "India", price: 83.94, changePct: 0.08, community: "forex", tag: "USDINR", description: "Rupees per US dollar — central to import costs, IT earnings and foreign flows." },
  { id: "eurinr", symbol: "EUR/INR", name: "Euro / Indian Rupee", kind: "forex", region: "India", price: 90.62, changePct: -0.14, community: "forex", tag: "EURINR", description: "Rupees per euro." },
  { id: "dxy", symbol: "DXY", name: "US Dollar Index", kind: "forex", region: "Global", price: 104.2, changePct: 0.12, community: "forex", tag: "DXY", description: "The dollar against a basket of major currencies." },
  { id: "in10y", symbol: "IN 10Y", name: "India 10-Year Govt Bond Yield", kind: "bond", region: "India", price: 6.84, changePct: -0.29, unit: "%", community: "macroeconomics", tag: "Bonds", description: "Yield on the benchmark Indian government bond — a reference rate for valuations." },
  { id: "us10y", symbol: "US 10Y", name: "US 10-Year Treasury Yield", kind: "bond", region: "Global", price: 4.21, changePct: 0.48, unit: "%", community: "macroeconomics", tag: "USTreasury", description: "Yield on the 10-year US Treasury — a global risk-free benchmark." },
  { id: "btc", symbol: "BTC", name: "Bitcoin", kind: "crypto", region: "Global", price: 68420, changePct: 2.31, unit: "$", community: "cryptocurrency", tag: "BTC", description: "The largest cryptocurrency by market value. Highly volatile." },
  { id: "eth", symbol: "ETH", name: "Ethereum", kind: "crypto", region: "Global", price: 3480, changePct: 1.74, unit: "$", community: "cryptocurrency", tag: "ETH", description: "Smart-contract platform token. Highly volatile." },
];

export const TICKER_IDS = ["nifty50", "sensex", "banknifty", "nasdaq", "sp500", "gold", "silver", "crude", "usdinr"];

export const instrumentById = (id: string) => instruments.find((i) => i.id === id.toLowerCase());
export const instrumentByTag = (tag: string) =>
  instruments.find((i) => i.tag.toLowerCase() === tag.toLowerCase());
