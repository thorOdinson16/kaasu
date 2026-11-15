import { createFileRoute, Link } from "@tanstack/react-router";

import { AppLayout } from "@/components/kaasu/AppLayout";
import { LiveHeadlines } from "@/components/kaasu/LiveHeadlines";
import { NewsCard } from "@/components/kaasu/NewsCard";
import { TrendingDiscussionsWidget, TrendingStocksWidget } from "@/components/kaasu/Widgets";
import { news } from "@/data/news";
import { cn } from "@/lib/utils";

const CATEGORIES = [
  "Indian Markets",
  "Global Markets",
  "Corporate News",
  "Economy",
  "Banking",
  "Commodities",
  "Technology",
  "IPOs",
  "Regulation",
  "Cryptocurrency",
] as const;

export const Route = createFileRoute("/news/")({
  validateSearch: (s: Record<string, unknown>): { category?: string | undefined } => ({
    category: typeof s["category"] === "string" ? s["category"] : undefined,
  }),
  head: () => ({ meta: [{ title: "News — Kaasu" }] }),
  component: NewsPage,
});

function NewsPage() {
  const { category } = Route.useSearch();
  const active = CATEGORIES.find((c) => c === category);
  const list = [...news]
    .filter((n) => !active || n.category === active)
    .sort((a, b) => b.createdAt - a.createdAt);

  return (
    <AppLayout
      right={
        <>
          <TrendingDiscussionsWidget />
          <TrendingStocksWidget />
        </>
      }
    >
      <h1 className="font-display text-2xl font-bold tracking-tight sm:text-[28px]">News</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Live headlines link out to their publishers. The explainers below are illustrative stories
        written for this prototype, not journalism.
      </p>
      <div className="my-4 flex gap-1 overflow-x-auto scrollbar-none" role="tablist">
        {[undefined, ...CATEGORIES].map((c) => (
          <Link
            key={c ?? "all"}
            to="/news"
            search={{ category: c }}
            role="tab"
            aria-selected={active === c}
            className={cn(
              "shrink-0 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              active === c
                ? "bg-elevated text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {c ?? "All"}
          </Link>
        ))}
      </div>
      <LiveHeadlines newsKey="market" title="Live market headlines" />
      <h2 className="mb-3 mt-6 font-display text-lg font-semibold">Illustrative explainers</h2>
      <div className="space-y-3">
        {list.length === 0 ? (
          <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
            No stories in this category yet.
          </div>
        ) : (
          list.map((n) => <NewsCard key={n.id} item={n} />)
        )}
      </div>
    </AppLayout>
  );
}
