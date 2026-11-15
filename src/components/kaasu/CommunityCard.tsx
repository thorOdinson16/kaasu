import { Link } from "@tanstack/react-router";

import type { Community } from "@/lib/types";
import { fmtCompact } from "@/lib/format";

import { CommunityIcon } from "./Identity";
import { JoinButton } from "./Widgets";

export function CommunityCard({ community: c, posts }: { community: Community; posts: number }) {
  return (
    <div className="panel flex flex-col p-4 transition-colors hover:border-primary/30">
      <div className="flex items-start gap-3">
        <CommunityIcon slug={c.slug} className="size-10 rounded-lg" />
        <div className="min-w-0 flex-1">
          <Link
            to="/community/$slug"
            params={{ slug: c.slug }}
            className="block truncate font-display font-semibold hover:underline"
          >
            {c.name}
          </Link>
          <div className="text-xs text-muted-foreground">{c.handle}</div>
        </div>
        <JoinButton slug={c.slug} />
      </div>
      <p className="mt-3 line-clamp-2 flex-1 text-sm text-muted-foreground">{c.description}</p>
      <div className="mt-3 flex gap-3 text-[11px] text-muted-foreground">
        <span className="num">{fmtCompact(c.members)} members (demo)</span>
        <span className="num">{posts} posts</span>
        <span>{c.category}</span>
      </div>
    </div>
  );
}
