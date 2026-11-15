import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { CommunityCard } from "@/components/kaasu/CommunityCard";
import { Page } from "@/components/kaasu/Page";
import { Button } from "@/components/ui/button";
import { communities } from "@/data/communities";
import { useKaasu } from "@/lib/store";
import type { Community } from "@/lib/types";

const CATEGORIES = ["All", "Equities", "Markets", "Macro", "Learning", "Alternative"] as const;

export const Route = createFileRoute("/communities/")({
  head: () => ({ meta: [{ title: "Communities — Kaasu" }] }),
  component: Communities,
});

function Communities() {
  const { posts, state } = useKaasu();
  const [cat, setCat] = useState<(typeof CATEGORIES)[number]>("All");
  const list: Community[] = communities.filter((c) => cat === "All" || c.category === cat);

  return (
    <Page wide>
      <h1 className="font-display text-2xl font-bold tracking-tight sm:text-[28px]">Communities</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Every financial topic gets its own discussion space. You've joined {state.joined.length}.
      </p>
      <div className="my-4 flex gap-1 overflow-x-auto scrollbar-none">
        {CATEGORIES.map((c) => (
          <Button
            key={c}
            size="sm"
            variant={cat === c ? "selected" : "subtle"}
            onClick={() => setCat(c)}
            aria-pressed={cat === c}
          >
            {c}
          </Button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((c) => (
          <CommunityCard
            key={c.slug}
            community={c}
            posts={posts.filter((p) => p.community === c.slug).length}
          />
        ))}
      </div>
      <p className="mt-4 text-[11px] text-muted-foreground">
        Member counts are illustrative demo figures.
      </p>
    </Page>
  );
}
