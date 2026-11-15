import type { BothSides } from "@/lib/types";

// Illustrative arguments written for the prototype — not investment recommendations.
export const bothSides: BothSides[] = [
  {
    topic: "HDFC Bank",
    ref: { type: "company", id: "HDFCBANK" },
    bull: [
      {
        point: "Potential for stronger profitability as operating performance improves.",
        detail:
          "A large, established franchise could see return ratios recover as integration effects fade.",
      },
      {
        point: "Branch network as a long-term deposit engine.",
        detail: "New branches typically take time to mature into deposit contributors.",
      },
    ],
    bear: [
      {
        point: "Potential pressure from margins, competition and deposit mobilisation.",
        detail: "If deposits lag loans, the bank may need costlier funding or slower growth.",
      },
      {
        point: "Sector-wide competition for retail deposits.",
        detail: "Peers are pursuing the same savers, which can keep deposit costs elevated.",
      },
    ],
    assumptions: [
      "Credit growth remains healthy across the system",
      "No major asset-quality shock",
    ],
    sources: ["Quarterly investor presentations (user-cited)", "Annual report (user-cited)"],
  },
  {
    topic: "Reliance Industries",
    ref: { type: "company", id: "RELIANCE" },
    bull: [
      {
        point: "Consumer businesses could drive the next leg of earnings.",
        detail: "Retail and digital have scale and could benefit from operating leverage.",
      },
      {
        point: "Energy cash flows fund growth internally.",
        detail: "Legacy cash generation reduces reliance on external capital.",
      },
    ],
    bear: [
      {
        point: "Capital intensity across several growth bets.",
        detail: "Running many capex-heavy businesses at once compounds execution risk.",
      },
      {
        point: "Conglomerate discount may persist.",
        detail: "Cross-subsidy makes it harder to see which segments earn their cost of capital.",
      },
    ],
    assumptions: ["Segment multiples broadly stable", "Capex moderates over time"],
    sources: ["Segment disclosures in results filings (user-cited)"],
  },
  {
    topic: "Infosys",
    ref: { type: "company", id: "INFY" },
    bull: [
      {
        point: "Margin discipline creates operating leverage on recovery.",
        detail: "Cost control through weak periods can amplify earnings when demand returns.",
      },
    ],
    bear: [
      {
        point: "AI could compress billable effort faster than expected.",
        detail: "Efficiency-led deals may reduce revenue per project before new work scales.",
      },
    ],
    assumptions: ["Discretionary spend stabilises", "Pricing pressure is gradual"],
    sources: ["Investor presentations (user-cited)"],
  },
  {
    topic: "Gold",
    ref: { type: "instrument", id: "gold" },
    bull: [
      {
        point: "Diversifier that has historically behaved differently in stress.",
        detail: "Can reduce overall portfolio volatility when held in modest proportions.",
      },
    ],
    bear: [
      {
        point: "No cash flows; returns depend entirely on price change.",
        detail: "Long stretches of flat real returns are possible.",
      },
    ],
    assumptions: ["Used as a portfolio component rather than a standalone bet"],
    sources: ["General asset-allocation literature (user-cited)"],
  },
  {
    topic: "NIFTY 50",
    ref: { type: "instrument", id: "nifty50" },
    bull: [
      {
        point: "Broad-based earnings growth supports valuations.",
        detail:
          "If earnings keep compounding, today's multiples could look reasonable in hindsight.",
      },
    ],
    bear: [
      {
        point: "Elevated multiples leave less room for disappointment.",
        detail: "A slowdown in earnings growth could trigger multiple compression.",
      },
    ],
    assumptions: ["Domestic flows remain steady"],
    sources: ["Index factsheets (user-cited)"],
  },
];

export const bothSidesFor = (id: string) =>
  bothSides.find((b) => b.ref.id.toLowerCase() === id.toLowerCase());
