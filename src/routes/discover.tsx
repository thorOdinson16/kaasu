import { createFileRoute, Link } from "@tanstack/react-router";

import { DiscussionCard } from "@/components/kaasu/DiscussionCard";
import { Page, SectionTitle } from "@/components/kaasu/Page";
import {
  MarketPulseWidget,
  PopularCommunitiesWidget,
  TrendingStocksWidget,
  useDiscussionCounts,
} from "@/components/kaasu/Widgets";
import { isResearch, sortPosts } from "@/lib/feed";
import { useKaasu } from "@/lib/store";

export const Route = createFileRoute("/discover")({
  head: () => ({ meta: [{ title: "Discover — Kaasu" }] }),
  component: Discover,
});

function Discover() {
  const { posts, score, commentCount, state } = useKaasu();
  useDiscussionCounts();
  const ctx = {
    score,
    commentCount,
    joined: state.joined,
    followedCompanies: state.followedCompanies,
    followedUsers: state.followedUsers,
    now: state.now,
  };
  const trending = sortPosts(posts, "Hot", ctx).slice(0, 5);
  const research = sortPosts(posts.filter(isResearch), "Latest", ctx).slice(0, 3);

  const tagCounts = new Map<string, number>();
  for (const p of posts) for (const t of p.tags) tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1);
  const topics = [...tagCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);

  return (
    <Page wide>
      <h1 className="font-display text-2xl font-bold tracking-tight sm:text-[28px]">Discover</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Find what the market is talking about. Activity figures are illustrative.
      </p>
      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-8">
          <section>
            <SectionTitle>Trending discussions</SectionTitle>
            <div className="space-y-2">
              {trending.map((p) => (
                <DiscussionCard key={p.id} post={p} compact />
              ))}
            </div>
          </section>
          <section>
            <SectionTitle>Trending economic topics</SectionTitle>
            <div className="flex flex-wrap gap-2">
              {topics.map(([t, n]) => (
                <Link
                  key={t}
                  to="/search"
                  search={{ q: t, type: undefined }}
                  className="num rounded-md bg-elevated px-2.5 py-1 text-xs text-muted-foreground hover:text-foreground"
                >
                  #{t} <span className="text-[10px]">· {n}</span>
                </Link>
              ))}
            </div>
          </section>
          <section>
            <SectionTitle
              action={
                <Link to="/research" className="text-xs font-medium text-primary hover:underline">
                  All research →
                </Link>
              }
            >
              New research
            </SectionTitle>
            <div className="space-y-2">
              {research.map((p) => (
                <DiscussionCard key={p.id} post={p} compact />
              ))}
            </div>
          </section>
        </div>
        <aside className="space-y-4">
          <PopularCommunitiesWidget />
          <TrendingStocksWidget />
          <MarketPulseWidget />
        </aside>
      </div>
    </Page>
  );
}
