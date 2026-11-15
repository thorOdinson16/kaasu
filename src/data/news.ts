import type { NewsItem } from "@/lib/types";
import { hoursAgo } from "@/lib/time";

// ILLUSTRATIVE NEWS — written for the prototype by "Kaasu Demo Desk". These are explainers and
// hypothetical scenarios, not real reporting. Real integrations must keep publisher attribution.
export const DEMO_PUBLISHER = "Kaasu Demo Desk";

export const news: NewsItem[] = [
  {
    id: "n1",
    headline: "What typically drives a week of foreign portfolio outflows from Indian equities",
    publisher: DEMO_PUBLISHER,
    createdAt: hoursAgo(14),
    category: "Indian Markets",
    summary:
      "An explainer on the global and local factors that tend to coincide with FPI selling, and how domestic flows can offset it.",
    body: [
      "Foreign portfolio investors (FPIs) allocate across many emerging markets at once. Weeks of net selling in India often reflect global decisions — a stronger dollar, higher US yields or a shift toward other markets — rather than India-specific news.",
      "Domestic institutional investors, supported by recurring retail investments, have increasingly acted as a counterweight. This explainer uses no real flow figures; it describes a common pattern discussed by market participants.",
    ],
    companies: [],
    instruments: ["nifty50", "usdinr"],
    communities: ["indian-markets", "macroeconomics"],
    market: "Indian equities",
  },
  {
    id: "n2",
    headline: "Beyond the repo rate: a checklist for reading an RBI policy statement",
    publisher: DEMO_PUBLISHER,
    createdAt: hoursAgo(10),
    category: "Economy",
    summary:
      "Stance, liquidity commentary and inflation projections can matter as much as the headline rate. Here's what each signals.",
    body: [
      "The headline decision on the policy repo rate is only one part of a monetary policy statement. The stated stance, commentary on system liquidity, and revised projections for inflation and growth are closely read by bond and banking-sector participants.",
      "This is an illustrative explainer and does not describe any specific policy meeting.",
    ],
    companies: ["HDFCBANK", "ICICIBANK"],
    instruments: ["in10y", "banknifty"],
    communities: ["macroeconomics", "banking-finance"],
    market: "Rates",
  },
  {
    id: "n3",
    headline: "Reliance's consumer businesses: the questions investors ask ahead of results",
    publisher: DEMO_PUBLISHER,
    createdAt: hoursAgo(20),
    category: "Corporate News",
    summary:
      "Retail footprint, digital subscriber trends and capital spending are frequent discussion points before a results announcement.",
    body: [
      "Ahead of quarterly results, discussion around Reliance Industries commonly centres on the growth of its retail and digital businesses relative to its energy operations, as well as the pace of capital expenditure.",
      "This item is a sample written for the Kaasu prototype. It does not report any actual result, guidance or company statement.",
    ],
    companies: ["RELIANCE"],
    instruments: [],
    communities: ["stock-analysis", "indian-equities"],
    market: "Indian equities",
  },
  {
    id: "n4",
    headline: "Why deposit growth is in focus for banks heading into results season",
    publisher: DEMO_PUBLISHER,
    createdAt: hoursAgo(26),
    category: "Banking",
    summary:
      "When loans grow faster than deposits, banks face a choice between slower lending and higher funding costs.",
    body: [
      "Banks fund loans largely through deposits. When credit demand outpaces deposit growth, lenders may raise deposit rates, lean on costlier borrowings, or slow lending — each with implications for margins.",
      "This is an illustrative explainer and contains no real bank data.",
    ],
    companies: ["HDFCBANK", "ICICIBANK"],
    instruments: ["banknifty"],
    communities: ["banking-finance"],
    market: "Banking",
  },
  {
    id: "n5",
    headline: "IT services and the discretionary spending debate, explained",
    publisher: DEMO_PUBLISHER,
    createdAt: hoursAgo(32),
    category: "Technology",
    summary:
      "How client budgets, large deals and AI-led efficiency shape the outlook conversation for Indian IT companies.",
    body: [
      "Indian IT services companies earn a large share of revenue from discretionary projects that clients can delay when budgets tighten. Large multi-year deals offer visibility, while AI tools are changing how work is priced.",
      "Sample explainer for the prototype; no real company guidance is described.",
    ],
    companies: ["INFY", "TCS"],
    instruments: ["niftyit", "usdinr"],
    communities: ["technology-stocks"],
    market: "Technology",
  },
  {
    id: "n6",
    headline: "Gold in rupees vs gold in dollars: why the currency matters",
    publisher: DEMO_PUBLISHER,
    createdAt: hoursAgo(40),
    category: "Commodities",
    summary:
      "Indian gold prices reflect both the global dollar price and the USD/INR exchange rate.",
    body: [
      "Gold is priced globally in US dollars. For Indian buyers, the domestic price also moves with the rupee: a weaker rupee raises the local price even if the dollar price is unchanged.",
      "Illustrative explainer; figures on Kaasu's ticker are demo data.",
    ],
    companies: [],
    instruments: ["gold", "usdinr"],
    communities: ["commodities", "forex"],
    market: "Commodities",
  },
  {
    id: "n7",
    headline: "When crude oil moves, which parts of the Indian market feel it?",
    publisher: DEMO_PUBLISHER,
    createdAt: hoursAgo(8),
    category: "Commodities",
    summary:
      "India imports most of its crude, so oil prices ripple through inflation, the current account and several sectors' margins.",
    body: [
      "Oil marketing companies, aviation, paints, tyres and chemicals are commonly cited as sensitive to crude prices because petroleum-derived inputs form a large share of their costs.",
      "This is a sample explainer for the prototype; the crude move shown on the ticker is demo data.",
    ],
    companies: ["RELIANCE"],
    instruments: ["crude"],
    communities: ["commodities", "macroeconomics"],
    market: "Energy",
  },
  {
    id: "n8",
    headline: "How US Treasury yields can influence emerging-market flows",
    publisher: DEMO_PUBLISHER,
    createdAt: hoursAgo(48),
    category: "Global Markets",
    summary:
      "Higher risk-free returns in the US can reduce the relative appeal of emerging-market assets.",
    body: [
      "When US Treasury yields rise, global investors earn more on a low-risk asset, which can raise the bar for investing in riskier emerging markets. The effect varies with growth expectations and currency moves.",
      "Illustrative explainer for the Kaasu prototype.",
    ],
    companies: [],
    instruments: ["us10y", "dxy", "nifty50"],
    communities: ["global-markets", "macroeconomics"],
    market: "Global",
  },
  {
    id: "n9",
    headline: "Mainboard vs SME IPOs: different rules, different risks",
    publisher: DEMO_PUBLISHER,
    createdAt: hoursAgo(54),
    category: "IPOs",
    summary:
      "Listing requirements, disclosure depth and liquidity differ between the two segments.",
    body: [
      "Smaller companies can list on dedicated SME platforms with different eligibility norms than the main board. Liquidity after listing can be thinner, and disclosure depth may differ.",
      "Sample explainer; no specific IPO is described.",
    ],
    companies: [],
    instruments: [],
    communities: ["ipo-discussions"],
    market: "Primary markets",
  },
  {
    id: "n10",
    headline: "Why disclosure matters when people share opinions on stocks online",
    publisher: DEMO_PUBLISHER,
    createdAt: hoursAgo(60),
    category: "Regulation",
    summary:
      "Conflicts of interest, paid promotion and credentials — what readers should look for before trusting a post.",
    body: [
      "Financial opinions online can be influenced by holdings, sponsorships or affiliate arrangements. Clear disclosure helps readers weigh an argument appropriately. Kaasu shows self-disclosed interests on every contributor profile and labels any sponsored content.",
      "Illustrative explainer; it does not summarise any specific regulation.",
    ],
    companies: [],
    instruments: [],
    communities: ["finance-education"],
    market: "Regulation",
  },
  {
    id: "n11",
    headline: "Position sizing and volatility: how some investors approach crypto risk",
    publisher: DEMO_PUBLISHER,
    createdAt: hoursAgo(70),
    category: "Cryptocurrency",
    summary: "Large price swings mean allocation size often matters more than entry timing.",
    body: [
      "Because cryptocurrencies can move sharply in short periods, some investors limit exposure to an amount they could afford to lose. This explainer is educational and not a recommendation.",
    ],
    companies: [],
    instruments: ["btc", "eth"],
    communities: ["cryptocurrency"],
    market: "Crypto",
  },
  {
    id: "n12",
    headline: "Telecom ARPU explained: why average revenue per user is watched so closely",
    publisher: DEMO_PUBLISHER,
    createdAt: hoursAgo(80),
    category: "Corporate News",
    summary:
      "ARPU links tariffs, subscriber mix and data usage to a telecom operator's revenue growth.",
    body: [
      "Average revenue per user (ARPU) is a key metric for telecom operators. It rises with tariff changes, a shift toward postpaid and higher data consumption.",
      "Sample explainer; no actual company metrics are reported.",
    ],
    companies: ["BHARTIARTL"],
    instruments: [],
    communities: ["indian-equities"],
    market: "Telecom",
  },
];

export const newsById = (id: string) => news.find((n) => n.id === id);
