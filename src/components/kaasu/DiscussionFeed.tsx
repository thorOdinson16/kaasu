import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { useKaasu, type MoreFilter } from "@/lib/store";
import type { Post } from "@/lib/types";

import { DiscussionCard } from "./DiscussionCard";

const PAGE = 20;

/**
 * Renders posts 20 at a time. When the loaded posts run out it can fetch older ones from the
 * server: `more` narrows that fetch to a community, company, instrument or author.
 */
export function DiscussionFeed({
  posts,
  empty,
  showCommunity = true,
  more,
}: {
  posts: Post[];
  empty?: ReactNode;
  showCommunity?: boolean;
  more?: MoreFilter;
}) {
  const { hasMorePosts, loadMorePosts } = useKaasu();
  const [visible, setVisible] = useState(PAGE);
  const [loading, setLoading] = useState(false);
  const [exhausted, setExhausted] = useState(false);

  if (posts.length === 0 && !hasMorePosts)
    return (
      <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
        {empty ?? "No discussions here yet."}
      </div>
    );

  const hidden = posts.length - visible;
  const canFetch = !exhausted && (more ? true : hasMorePosts);

  const showMore = async () => {
    if (hidden > 0) {
      setVisible((v) => v + PAGE);
      return;
    }
    setLoading(true);
    try {
      const res = await loadMorePosts(more ?? {});
      if (!res.hasMore) setExhausted(true);
      setVisible((v) => v + PAGE);
    } catch {
      setExhausted(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-2">
      {posts.slice(0, visible).map((p) => (
        <DiscussionCard key={p.id} post={p} showCommunity={showCommunity} />
      ))}
      {posts.length === 0 && (
        <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
          {empty ?? "No discussions here yet."}
        </div>
      )}
      {(hidden > 0 || canFetch) && (
        <div className="flex justify-center pt-2">
          <Button variant="soft" onClick={showMore} disabled={loading}>
            {loading ? "Loading…" : "Show more discussions"}
          </Button>
        </div>
      )}
    </div>
  );
}
