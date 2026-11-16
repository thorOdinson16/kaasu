import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { AppLayout } from "@/components/kaasu/AppLayout";
import { DiscussionFeed } from "@/components/kaasu/DiscussionFeed";
import { HomeRail } from "@/components/kaasu/HomeRail";
import { Button } from "@/components/ui/button";
import { isResearch, sortPosts } from "@/lib/feed";
import { useKaasu } from "@/lib/store";

const FILTERS = ["All", "Bullish", "Bearish", "Educational"] as const;

export const Route = createFileRoute("/research")({
  head: () => ({ meta: [{ title: "Research — Kaasu" }] }),
  component: Research,
});

function Research() {
  const { posts, score, commentCount, state, openComposer } = useKaasu();
  const [f, setF] = useState<(typeof FILTERS)[number]>("All");
  const ctx = {
    score,
    commentCount,
    joined: state.joined,
    followedCompanies: state.followedCompanies,
    followedUsers: state.followedUsers,
    now: state.now,
  };
  const list = sortPosts(posts.filter(isResearch), "Latest", ctx).filter(
    (p) => f === "All" || p.flair === f,
  );

  return (
    <AppLayout right={<HomeRail />}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-[28px]">
            Research
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Structured theses and analysis from the community. Opinions, not recommendations.
          </p>
        </div>
        <Button onClick={() => openComposer({ mode: "analysis" })}>Publish analysis</Button>
      </div>
      <div className="mb-3 flex gap-1">
        {FILTERS.map((x) => (
          <Button
            key={x}
            size="xs"
            variant={f === x ? "selected" : "subtle"}
            onClick={() => setF(x)}
            aria-pressed={f === x}
          >
            {x}
          </Button>
        ))}
      </div>
      <DiscussionFeed posts={list} empty="No research matches this filter yet." />
    </AppLayout>
  );
}
