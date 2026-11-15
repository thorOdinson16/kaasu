import { Link } from "@tanstack/react-router";
import { Check, Plus } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { communities } from "@/data/communities";
import { companies } from "@/data/companies";
import { news } from "@/data/news";
import { fmtCompact, fmtPrice } from "@/lib/format";
import { useQuotes } from "@/lib/quotes";
import { useKaasu } from "@/lib/store";
import { formatDate } from "@/lib/time";
import { cn } from "@/lib/utils";

import { Change } from "./Change";
import { DemoBadge } from "./DemoBadge";
import { PriceBadge } from "./PriceBadge";
import { CommunityIcon, CompanyLogo } from "./Identity";

export function Widget({
  title,
  badge,
  children,
  action,
  className,
}: {
  title: string;
  badge?: ReactNode;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("panel overflow-hidden", className)}>
      <div className="flex items-center justify-between gap-2 border-b px-4 py-2.5">
        <h2 className="font-display text-sm font-semibold">{title}</h2>
        {badge}
      </div>
      <div className="p-1.5">{children}</div>
      {action && <div className="border-t px-4 py-2">{action}</div>}
    </section>
  );
}

const row = "flex items-center gap-3 rounded-md px-2.5 py-2 hover:bg-elevated/60";

export function useDiscussionCounts() {
  const { posts } = useKaasu();
  const byCompany: Record<string, number> = {};
  const byTag: Record<string, number> = {};
  const byCommunity: Record<string, number> = {};
  for (const p of posts) {
    p.companies.forEach((c) => (byCompany[c] = (byCompany[c] ?? 0) + 1));
    p.tags.forEach((t) => (byTag[t] = (byTag[t] ?? 0) + 1));
    byCommunity[p.community] = (byCommunity[p.community] ?? 0) + 1;
  }
  return { byCompany, byTag, byCommunity };
}

export function TrendingStocksWidget() {
  const { byCompany } = useDiscussionCounts();
  const { company, anyLive } = useQuotes();
  const list = ["RELIANCE", "HDFCBANK", "ICICIBANK", "INFY", "TCS"].map((s) =>
    company(companies.find((c) => c.symbol === s)!),
  );
  return (
    <Widget title="Trending stocks" badge={<PriceBadge live={anyLive} />}>
      {list.map((c) => (
        <Link
          key={c.symbol}
          to="/stock/$symbol"
          params={{ symbol: c.symbol }}
          search={{ tab: undefined }}
          className={row}
        >
          <CompanyLogo symbol={c.symbol} className="size-7 text-[10px]" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium">{c.name}</div>
            <div className="text-[11px] text-muted-foreground">
              {byCompany[c.symbol] ?? 0} discussions
            </div>
          </div>
          <div className="text-right">
            <div className="num text-xs">₹{fmtPrice(c.price)}</div>
            <Change pct={c.changePct} className="text-[11px]" />
          </div>
        </Link>
      ))}
    </Widget>
  );
}

export function TrendingDiscussionsWidget({ exclude }: { exclude?: string }) {
  const { posts, score, commentCount } = useKaasu();
  const list = [...posts]
    .filter((p) => p.id !== exclude && !p.local)
    .sort((a, b) => score(b) + commentCount(b.id) * 8 - (score(a) + commentCount(a.id) * 8))
    .slice(0, 5);
  return (
    <Widget title="Trending discussions">
      {list.map((p, i) => (
        <Link
          key={p.id}
          to="/discussion/$id"
          params={{ id: p.id }}
          className={cn(row, "items-start")}
        >
          <span className="num mt-0.5 w-4 text-xs text-muted-foreground">{i + 1}</span>
          <div className="min-w-0 flex-1">
            <div className="line-clamp-2 text-sm leading-snug">{p.title}</div>
            <div className="mt-0.5 text-[11px] text-muted-foreground">
              {fmtCompact(score(p))} votes · {commentCount(p.id)} comments
            </div>
          </div>
        </Link>
      ))}
    </Widget>
  );
}

export function NewsWidget({ filter }: { filter?: (n: (typeof news)[number]) => boolean }) {
  const list = news.filter(filter ?? (() => true)).slice(0, 4);
  return (
    <Widget
      title="Latest financial news"
      badge={<DemoBadge label="Illustrative" />}
      action={
        <Link
          to="/news"
          search={{ category: undefined }}
          className="text-xs font-medium text-primary hover:underline"
        >
          All news →
        </Link>
      }
    >
      {list.map((n) => (
        <Link key={n.id} to="/news/$id" params={{ id: n.id }} className={cn(row, "block")}>
          <div className="line-clamp-2 text-sm leading-snug">{n.headline}</div>
          <div className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[11px] text-muted-foreground">
            <span>{n.publisher}</span>·<span>{formatDate(n.createdAt)}</span>
            {n.companies[0] && <span className="num text-primary">· {n.companies[0]}</span>}
          </div>
        </Link>
      ))}
    </Widget>
  );
}

export function JoinButton({ slug, size = "xs" }: { slug: string; size?: "xs" | "sm" }) {
  const { state, toggleJoin } = useKaasu();
  const joined = state.joined.includes(slug);
  return (
    <Button
      size={size}
      variant={joined ? "selected" : "soft"}
      onClick={() => toggleJoin(slug)}
      aria-pressed={joined}
    >
      {joined ? <Check /> : <Plus />}
      {joined ? "Joined" : "Join"}
    </Button>
  );
}

export function PopularCommunitiesWidget() {
  const list = [...communities].sort((a, b) => b.members - a.members).slice(0, 5);
  return (
    <Widget
      title="Popular communities"
      action={
        <Link to="/communities" className="text-xs font-medium text-primary hover:underline">
          Browse all communities →
        </Link>
      }
    >
      {list.map((c) => (
        <div key={c.slug} className={row}>
          <CommunityIcon slug={c.slug} className="size-7" />
          <Link to="/community/$slug" params={{ slug: c.slug }} className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium hover:underline">{c.name}</div>
            <div className="text-[11px] text-muted-foreground">
              {fmtCompact(c.members)} members (demo)
            </div>
          </Link>
          <JoinButton slug={c.slug} />
        </div>
      ))}
    </Widget>
  );
}

export function MarketPulseWidget() {
  const { byCompany, byTag, byCommunity } = useDiscussionCounts();
  const top = (o: Record<string, number>, n = 4) =>
    Object.entries(o)
      .sort((a, b) => b[1] - a[1])
      .slice(0, n);
  const max = (o: [string, number][]) => Math.max(1, ...o.map(([, v]) => v));
  const stocks = top(byCompany);
  const topics = top(
    Object.fromEntries(
      Object.entries(byTag).filter(([t]) => !companies.some((c) => c.symbol === t)),
    ),
    6,
  );
  const comms = top(byCommunity, 3);
  return (
    <Widget title="Market pulse" badge={<DemoBadge label="Illustrative" />}>
      <div className="space-y-4 px-2.5 py-2">
        <div>
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Most discussed stocks
          </div>
          {stocks.map(([s, v]) => (
            <Link
              key={s}
              to="/stock/$symbol"
              params={{ symbol: s }}
              search={{ tab: undefined }}
              className="group flex items-center gap-2 py-1 text-xs"
            >
              <span className="num w-20 group-hover:text-primary">{s}</span>
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-elevated">
                <span
                  className="block h-full rounded-full bg-info/70"
                  style={{ width: `${(v / max(stocks)) * 100}%` }}
                />
              </span>
              <span className="num w-4 text-right text-muted-foreground">{v}</span>
            </Link>
          ))}
        </div>
        <div>
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Trending topics
          </div>
          <div className="flex flex-wrap gap-1">
            {topics.map(([t]) => (
              <Link
                key={t}
                to="/search"
                search={{ q: t, type: undefined }}
                className="num rounded bg-elevated px-1.5 py-0.5 text-[11px] text-muted-foreground hover:text-foreground"
              >
                #{t}
              </Link>
            ))}
          </div>
        </div>
        <div>
          <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Most active communities
          </div>
          {comms.map(([slug, v]) => {
            const c = communities.find((x) => x.slug === slug);
            return c ? (
              <Link
                key={slug}
                to="/community/$slug"
                params={{ slug }}
                className="flex items-center gap-2 py-1 text-xs hover:text-primary"
              >
                <CommunityIcon slug={slug} className="size-5" />
                <span className="flex-1 truncate">{c.name}</span>
                <span className="num text-muted-foreground">{v} posts</span>
              </Link>
            ) : null;
          })}
        </div>
      </div>
    </Widget>
  );
}
