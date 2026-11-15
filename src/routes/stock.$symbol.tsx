import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Plus } from "lucide-react";
import { useState } from "react";

import { AppLayout } from "@/components/kaasu/AppLayout";
import { BothSidesPanel } from "@/components/kaasu/BothSidesPanel";
import { Change } from "@/components/kaasu/Change";
import { DemoBadge } from "@/components/kaasu/DemoBadge";
import { PriceBadge } from "@/components/kaasu/PriceBadge";
import { DiscussionFeed } from "@/components/kaasu/DiscussionFeed";
import { CompanyLogo } from "@/components/kaasu/Identity";
import { NewsCard } from "@/components/kaasu/NewsCard";
import { NotFoundPanel } from "@/components/kaasu/Page";
import { PostComposerBar } from "@/components/kaasu/PostComposerBar";
import { StockChart } from "@/components/kaasu/StockChart";
import { NewsWidget } from "@/components/kaasu/Widgets";
import { Button } from "@/components/ui/button";
import { bothSidesFor } from "@/data/both-sides";
import { communityBySlug } from "@/data/communities";
import { companyBySymbol } from "@/data/companies";
import { news } from "@/data/news";
import { isResearch, sortPosts } from "@/lib/feed";
import { fmtPrice } from "@/lib/format";
import { companyKey } from "@/lib/quote-map";
import { useQuotes } from "@/lib/quotes";
import { useKaasu } from "@/lib/store";
import { cn } from "@/lib/utils";

const TABS = [
  ["discussions", "Discussions"],
  ["overview", "Overview"],
  ["chart", "Price Chart"],
  ["financials", "Financials"],
  ["news", "News"],
  ["research", "Research"],
] as const;

const FILTERS = [
  "Popular",
  "Latest",
  "Questions",
  "Bullish",
  "Bearish",
  "Fundamental",
  "Technical",
] as const;
type Filter = (typeof FILTERS)[number];

export const Route = createFileRoute("/stock/$symbol")({
  validateSearch: (s: Record<string, unknown>): { tab?: string | undefined } => ({
    tab: typeof s["tab"] === "string" ? s["tab"] : undefined,
  }),
  head: ({ params }) => ({
    meta: [{ title: `${params.symbol.toUpperCase()} discussions — Kaasu` }],
  }),
  component: Company,
});

function Company() {
  const { symbol } = Route.useParams();
  const { tab: tabParam } = Route.useSearch();
  const base = companyBySymbol(symbol);
  const { company } = useQuotes();
  const c = base && company(base);
  const { posts, score, commentCount, state, toggleFollowCompany } = useKaasu();
  const [filter, setFilter] = useState<Filter>("Popular");
  if (!c) return <NotFoundPanel what="Company" />;

  const tab = TABS.find(([k]) => k === tabParam)?.[0] ?? "discussions";
  const following = state.followedCompanies.includes(c.symbol);
  const mine = posts.filter((p) => p.companies.includes(c.symbol));
  const ctx = {
    score,
    commentCount,
    joined: state.joined,
    followedCompanies: state.followedCompanies,
    followedUsers: state.followedUsers,
  };
  const has = (p: (typeof mine)[number], word: string) =>
    p.tags.some((t) => t.toLowerCase().includes(word));
  const list = (() => {
    switch (filter) {
      case "Latest":
        return sortPosts(mine, "Latest", ctx);
      case "Questions":
        return mine.filter((p) => p.flair === "Question");
      case "Bullish":
        return mine.filter((p) => p.flair === "Bullish");
      case "Bearish":
        return mine.filter((p) => p.flair === "Bearish");
      case "Fundamental":
        return mine.filter((p) => has(p, "fundamental"));
      case "Technical":
        return mine.filter((p) => has(p, "technical"));
      default:
        return sortPosts(mine, "Popular", ctx);
    }
  })();
  const bs = bothSidesFor(c.symbol);
  const community = communityBySlug(c.community);
  const companyNews = news.filter((n) => n.companies.includes(c.symbol));
  const maxRev = Math.max(...c.quarterly.map((q) => q.revenue));

  const metrics: [string, string][] = [
    ["Market cap", c.marketCap],
    ["P/E", c.pe.toFixed(1)],
    ["P/B", c.pb.toFixed(1)],
    ["EPS", `₹${fmtPrice(c.eps)}`],
    ["Revenue", c.revenue],
    ["Net profit", c.netProfit],
    ["Dividend yield", `${c.divYield.toFixed(2)}%`],
    ["52-week high", `₹${fmtPrice(c.high52)}`],
    ["52-week low", `₹${fmtPrice(c.low52)}`],
  ];

  const rail = (
    <>
      {bs && <BothSidesPanel data={bs} compact />}
      <NewsWidget filter={(n) => n.companies.includes(c.symbol)} />
    </>
  );

  return (
    <AppLayout right={rail}>
      <header className="panel p-4 sm:p-5">
        <div className="flex flex-wrap items-start gap-3">
          <CompanyLogo symbol={c.symbol} className="size-12 text-sm" />
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-xl font-bold sm:text-2xl">{c.name}</h1>
            <div className="num text-xs text-muted-foreground">
              NSE: {c.symbol} · {c.sector}
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              variant={following ? "selected" : "soft"}
              onClick={() => toggleFollowCompany(c.symbol)}
              aria-pressed={following}
            >
              {following ? <Check /> : <Plus />} {following ? "Following" : "Follow"}
            </Button>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-x-6 gap-y-2">
          <div>
            <div className="num text-2xl font-semibold">₹{fmtPrice(c.price)}</div>
            <Change pct={c.changePct} icon />
          </div>
          <div className="text-xs text-muted-foreground">
            Market cap <span className="num text-foreground">{c.marketCap}</span>{" "}
            <span className="text-[10px]">(demo)</span>
          </div>
          <PriceBadge live={c.live} />
        </div>
      </header>

      <div
        className="sticky top-[5.5rem] z-20 -mx-1 mt-3 bg-background/95 px-1 py-2 backdrop-blur"
        role="tablist"
        aria-label="Company"
      >
        <div className="flex gap-1 overflow-x-auto scrollbar-none">
          {TABS.map(([k, label]) => (
            <Link
              key={k}
              to="/stock/$symbol"
              params={{ symbol: c.symbol }}
              search={{ tab: k === "discussions" ? undefined : k }}
              role="tab"
              aria-selected={tab === k}
              resetScroll={false}
              className={cn(
                "shrink-0 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                tab === k
                  ? "bg-elevated text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </Link>
          ))}
        </div>
      </div>

      <div className="mt-3">
        {tab === "discussions" && (
          <>
            <PostComposerBar
              base={{ companies: [c.symbol], community: c.community }}
              placeholder={`Start a discussion about ${c.name}…`}
            />
            <div className="mt-3 flex gap-1 overflow-x-auto scrollbar-none">
              {FILTERS.map((f) => (
                <Button
                  key={f}
                  size="xs"
                  variant={filter === f ? "selected" : "subtle"}
                  onClick={() => setFilter(f)}
                  aria-pressed={filter === f}
                >
                  {f}
                </Button>
              ))}
            </div>
            <div className="mt-3">
              <DiscussionFeed
                posts={list}
                showCommunity={false}
                empty={`No ${filter.toLowerCase()} discussions about ${c.name} yet. Start one above.`}
              />
            </div>
          </>
        )}

        {tab === "overview" && (
          <section className="panel space-y-4 p-4">
            <p className="text-sm leading-relaxed">{c.description}</p>
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {metrics.map(([k, v]) => (
                <div key={k} className="rounded-md bg-elevated px-3 py-2">
                  <dt className="text-[11px] text-muted-foreground">{k}</dt>
                  <dd className="num text-sm font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="text-[11px] text-muted-foreground">
              All figures are illustrative demo data, not reported financials.
            </p>
            {community && (
              <Link
                to="/community/$slug"
                params={{ slug: community.slug }}
                className="text-sm text-info hover:underline"
              >
                Join the {community.name} community →
              </Link>
            )}
          </section>
        )}

        {tab === "chart" && (
          <section className="panel p-4">
            <StockChart
              id={c.symbol}
              price={c.price}
              quoteKey={c.live ? companyKey(c.symbol) : undefined}
            />
          </section>
        )}

        {tab === "financials" && (
          <section className="panel p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display font-semibold">Quarterly revenue and profit (₹ cr)</h2>
              <DemoBadge label="Illustrative" />
            </div>
            <div className="space-y-3">
              {c.quarterly.map((q) => (
                <div key={q.quarter} className="text-sm">
                  <div className="mb-1 flex justify-between">
                    <span className="font-medium">{q.quarter}</span>
                    <span className="num text-xs text-muted-foreground">
                      Revenue {q.revenue.toLocaleString("en-IN")} · Profit{" "}
                      {q.profit.toLocaleString("en-IN")}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-elevated">
                    <div
                      className="h-full rounded-full bg-info/70"
                      style={{ width: `${(q.revenue / maxRev) * 100}%` }}
                    />
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-elevated">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${(q.profit / maxRev) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-3 flex gap-4 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-info/70" /> Revenue
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-primary" /> Profit
              </span>
            </div>
          </section>
        )}

        {tab === "news" && (
          <div className="space-y-3">
            {companyNews.length === 0 ? (
              <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
                No illustrative stories tagged {c.name} yet.
              </div>
            ) : (
              companyNews.map((n) => <NewsCard key={n.id} item={n} />)
            )}
          </div>
        )}

        {tab === "research" && (
          <DiscussionFeed
            posts={mine.filter(isResearch)}
            showCommunity={false}
            empty={`No research on ${c.name} yet. Publish a detailed analysis from the composer.`}
          />
        )}
      </div>
    </AppLayout>
  );
}
