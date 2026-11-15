import type { ReactNode } from "react";

import type { Post } from "@/lib/types";

import { DiscussionCard } from "./DiscussionCard";

export function DiscussionFeed({
  posts,
  empty,
  showCommunity = true,
}: {
  posts: Post[];
  empty?: ReactNode;
  showCommunity?: boolean;
}) {
  if (posts.length === 0)
    return (
      <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
        {empty ?? "No discussions here yet."}
      </div>
    );
  return (
    <div className="space-y-2">
      {posts.map((p) => (
        <DiscussionCard key={p.id} post={p} showCommunity={showCommunity} />
      ))}
    </div>
  );
}
