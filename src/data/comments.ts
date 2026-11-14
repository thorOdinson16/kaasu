import type { Comment } from "@/lib/types";
import { hoursAgo } from "@/lib/time";

type Seed = [id: string, parent: string | null, author: string, body: string, votes: number, h: number];

const thread = (postId: string, rows: Seed[]): Comment[] =>
  rows.map(([id, parentId, author, body, votes, h]) => ({
    id,
    postId,
    parentId,
    author,
    body,
    votes,
    createdAt: hoursAgo(h),
  }));

// DEMO COMMENTS — fictional contributors.
export const seedComments: Comment[] = [
  ...thread("p1", [
    ["c1", null, "ValueLedger", "Index P/E alone is misleading. The mix has shifted toward higher-ROE sectors, so a structurally higher multiple isn't crazy. The question is whether ROEs hold.", 88, 1.8],
    ["c2", "c1", "MarketObserver", "Fair — but higher ROE sectors also tend to be more cyclical in earnings revisions. I'd want to see revisions stay positive for a few quarters.", 41, 1.6],
    ["c3", "c2", "MacroLens", "And don't ignore the rate backdrop. If the risk-free rate drifts lower, the same earnings deserve a higher multiple, mechanically.", 33, 1.4],
    ["c4", null, "SectorScout", "Large caps feel OK to me. Small and mid caps are where I'd argue \"expensive\" is clearly the right word.", 52, 1.5],
    ["c5", "c4", "OptionsOm", "Agree. Breadth has been great but quality dispersion in small caps is huge.", 12, 1.2],
  ]),
  ...thread("p2", [
    ["c6", null, "ValueLedger", "Over three years I'd say retail. Digital is more mature in its growth curve, and new energy is a five-plus year story for earnings.", 74, 2.8],
    ["c7", "c6", "EquityExplorer", "Interesting — what makes you think retail scales faster than digital from here? Store expansion is capital heavy.", 38, 2.6],
    ["c8", "c7", "ValueLedger", "Mostly operating leverage on the existing footprint, plus the quick-commerce/online mix. But you're right that capex is the swing factor.", 29, 2.4],
    ["c9", "c8", "DividendDidi", "Also worth watching working-capital days in retail — that tells you whether growth is self-funding.", 17, 2.1],
    ["c10", null, "MarketObserver", "I'd push back on picking one. The bull case is that cash from energy funds the consumer businesses — it's the combination that matters.", 61, 2.5],
    ["c11", "c10", "ChainSkeptic", "That's also the bear case though. Cross-subsidy means you can't easily tell which business earns its cost of capital.", 44, 2.3],
    ["c12", null, "CuriousInvestor", "Beginner question: where do I find the segment-wise numbers? Is it in the quarterly results?", 19, 2.0],
    ["c13", "c12", "PatientTeacher", "Yes — look for the 'segment information' note in the results filing. It splits revenue and EBIT by business. Great habit to build early!", 31, 1.9],
  ]),
  ...thread("p3", [
    ["c14", null, "ValueLedger", "Loan-to-deposit ratio trajectory, full stop. Everything else follows from how fast deposits grow.", 46, 4.5],
    ["c15", "c14", "BankAnalyst", "Mostly agree, though I'd add CASA mix — not just how much deposit growth, but how expensive it is.", 27, 4.2],
    ["c16", null, "MarketObserver", "Cost-to-income too. Branch expansion to gather deposits shows up there first.", 21, 4.0],
    ["c17", null, "CuriousInvestor", "What's a 'slippage' in banking terms?", 9, 3.5],
    ["c18", "c17", "BankAnalyst", "Loans that newly turn non-performing during the quarter. Think of it as the inflow into bad loans, before recoveries.", 24, 3.3],
  ]),
  ...thread("p4", [
    ["c19", null, "BankAnalyst", "The chain usually breaks at the 'flows' step. FPIs also care about relative valuations and earnings momentum, not just US yields.", 39, 5.5],
    ["c20", "c19", "MacroLens", "Right, and domestic flows now offset FPI moves far more than a decade ago.", 22, 5.2],
    ["c21", null, "ValueLedger", "INR moves feed directly into IT services earnings. A weaker rupee is a tailwind there — something people forget in the macro debate.", 31, 5.0],
  ]),
  ...thread("p5", [
    ["c22", null, "PatientTeacher", "This is the right framing. Asset allocation is about the job each asset does, not a horse race.", 28, 7.5],
    ["c23", null, "DividendDidi", "I keep a fixed percentage in gold and rebalance yearly. Boring, but it forces me to sell what has run up.", 34, 7.0],
    ["c24", "c23", "GoldAndBeyond", "Rebalancing discipline is underrated. Do you use bands or a calendar?", 11, 6.8],
  ]),
  ...thread("p6", [
    ["c25", null, "PatientTeacher", "Think of a stock's value as all its future cash flows brought back to today. The 'bringing back' uses a discount rate that starts from the risk-free bond yield. Higher yield → bigger discount → lower present value → lower fair multiple.", 64, 0.8],
    ["c26", "c25", "CuriousInvestor", "So if bond yields fall, valuations should rise even if earnings don't change?", 18, 0.7],
    ["c27", "c26", "PatientTeacher", "Mechanically, yes. In practice yields often fall *because* growth is slowing, so earnings expectations fall too. Both moving parts matter.", 41, 0.6],
    ["c28", null, "MacroLens", "Also: long-duration stocks (growth companies with cash flows far in the future) are more sensitive to rate changes than mature dividend payers.", 29, 0.5],
  ]),
  ...thread("p7", [
    ["c29", null, "OptionsOm", "Appreciate the invalidation level. Too many charts online never say where they'd be wrong.", 22, 3.5],
    ["c30", null, "ValueLedger", "Respectfully sceptical of range breakouts on index level — but agree volume confirmation is the honest test.", 10, 3.2],
  ]),
  ...thread("p8", [
    ["c31", null, "BankAnalyst", "Liquidity commentary. It moves short-term rates and bank funding costs more than a 25bp change does.", 35, 8.5],
    ["c32", null, "CuriousInvestor", "What does 'stance' mean in an RBI statement?", 8, 8.0],
    ["c33", "c32", "MacroLens", "It signals the direction the RBI leans — e.g. 'neutral' vs 'withdrawal of accommodation'. Markets read it as a hint about future decisions.", 26, 7.8],
  ]),
  ...thread("p9", [
    ["c34", null, "ValueLedger", "Unit economics and cash runway. If I can't see a path to self-funding growth, I skip it.", 19, 10.5],
    ["c35", null, "EquityExplorer", "Read the 'objects of the issue' section — how much is fresh capital vs. existing holders selling tells you a lot.", 27, 10.2],
  ]),
  ...thread("p10", [
    ["c36", null, "ChartSmith", "Counterpoint: margin discipline is partly why revenue growth lagged peers in some quarters. It's a trade-off, not a free lunch.", 24, 13.5],
    ["c37", "c36", "ValueLedger", "Agree it's a trade-off. My argument is that the market prices the growth side but not the optionality on margins.", 15, 13.0],
    ["c38", null, "MarketObserver", "Good structure — the explicit assumptions section makes this easy to argue with.", 12, 12.5],
  ]),
  ...thread("p11", [
    ["c39", null, "ValueLedger", "Strong steel-man. The counter is that a large branch network is a deposit engine that takes time to show up in numbers.", 30, 19.0],
    ["c40", "c39", "BankAnalyst", "Yes — which is why I put 'faster branch-led deposit gathering' as the main risk to this bear case.", 18, 18.5],
    ["c41", null, "SectorScout", "Appreciate the disclosure at the top. More of this, please.", 14, 18.0],
  ]),
  ...thread("p12", [
    ["c42", null, "BankAnalyst", "The holdco discount assumption is doing a lot of work. 10% vs 20% is a huge swing at this market cap.", 33, 25.0],
    ["c43", "c42", "EquityExplorer", "Exactly why I left it as a range. Would love to hear what drives people's choice of discount.", 16, 24.5],
  ]),
  ...thread("p13", [
    ["c44", null, "ValueLedger", "Paint companies tend to show it with a one-to-two quarter lag via raw-material inventory.", 14, 6.5],
    ["c45", null, "MacroLens", "And the rupee matters too — crude in INR terms is what hits the import bill.", 11, 6.0],
  ]),
  ...thread("p14", [
    ["c46", null, "SectorScout", "The 14-minute interval is far too specific. I feel seen.", 48, 9.5],
    ["c47", "c46", "OptionsOm", "Some of us have a system.", 31, 9.3],
    ["c48", null, "PatientTeacher", "Healthy reminder: checking prices less often is often linked with better long-term decisions.", 22, 9.0],
  ]),
  ...thread("p16", [
    ["c49", null, "GoldAndBeyond", "Clear regulation and a small position size I can afford to lose entirely. That's my bar.", 17, 14.5],
    ["c50", null, "PatientTeacher", "Good question format. 'What would change your mind' is the most useful sentence in investing.", 13, 14.0],
  ]),
  ...thread("p18", [
    ["c51", null, "ValueLedger", "Ratio charts are underused. Nice post.", 9, 17.5],
    ["c52", null, "OptionsOm", "How do you adjust for dividends in the ratio?", 4, 17.0],
  ]),
  ...thread("p19", [
    ["c53", null, "MacroLens", "Outflow weeks often coincide with a stronger dollar rather than anything India-specific.", 21, 12.5],
    ["c54", null, "DividendDidi", "Domestic SIP flows have been a steady counterweight. Headlines rarely mention that.", 18, 12.0],
  ]),
  ...thread("p21", [
    ["c55", null, "ValueLedger", "Consistency is a feature that rarely gets credit in short-term debates. Looking forward to the long version.", 8, 29.0],
  ]),
  ...thread("p22", [
    ["c56", null, "BankAnalyst", "Reserves give the RBI room to lean against sharp moves in either direction.", 12, 21.5],
    ["c57", null, "ValueLedger", "For IT exporters, low volatility is arguably more useful than a weak rupee — it makes hedging cheaper.", 9, 21.0],
  ]),
  ...thread("p23", [
    ["c58", null, "MarketObserver", "Execution risk is real, but the group has a long record of delivering large projects. The question is returns, not delivery.", 20, 33.0],
    ["c59", "c58", "EquityExplorer", "Well put — delivery vs. returns on capital is exactly the distinction I was fumbling for.", 11, 32.5],
  ]),
  ...thread("p24", [
    ["c60", null, "ChartSmith", "Short term it shrinks the pie per project; long term it might grow the number of projects. Timing is the whole debate.", 26, 27.0],
    ["c61", null, "BankAnalyst", "From the client side (banking), AI budgets are new money, not just reallocated IT spend — at least for now.", 18, 26.5],
    ["c62", "c61", "ValueLedger", "That's a useful data point. Do you see it in vendor counts too?", 7, 26.0],
  ]),
];
