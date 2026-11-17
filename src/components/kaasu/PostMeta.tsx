import { VerifiedMark } from "./VerifiedMark";
import { Link } from "@tanstack/react-router";

import { Badge } from "@/components/ui/badge";
import { communityBySlug } from "@/data/communities";
import { userByName } from "@/data/users";
import type { Flair } from "@/lib/types";
import { timeAgo } from "@/lib/time";
import { cn } from "@/lib/utils";

import { CommunityIcon, UserAvatar } from "./Identity";

const FLAIR_VARIANT: Partial<Record<Flair, "up" | "down" | "info" | "accent" | "flair">> = {
  Bullish: "up",
  Bearish: "down",
  Question: "info",
  Analysis: "accent",
  Educational: "accent",
};

export function FlairBadge({ flair, className }: { flair: Flair; className?: string }) {
  return (
    <Badge
      variant={FLAIR_VARIANT[flair] ?? "flair"}
      className={cn("px-1.5 py-0 text-[11px]", className)}
    >
      {flair}
    </Badge>
  );
}

export function ContributorBadge({ username }: { username: string }) {
  const u = userByName(username);
  const b = u?.badges[0];
  if (!b) return null;
  return (
    <span
      className="hidden rounded bg-info/10 px-1.5 text-[10px] font-medium text-info sm:inline"
      title="Platform participation badge — not a professional qualification"
    >
      {b}
    </span>
  );
}

export function PostMeta({
  community,
  author,
  createdAt,
  flair,
  showCommunity = true,
  verified,
}: {
  community: string;
  author: string;
  createdAt: number;
  flair: Flair;
  showCommunity?: boolean;
  verified?: string | undefined;
}) {
  const c = communityBySlug(community);
  return (
    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
      {showCommunity && c && (
        <>
          <Link
            to="/community/$slug"
            params={{ slug: c.slug }}
            className="flex items-center gap-1.5 font-semibold text-foreground hover:underline"
          >
            <CommunityIcon slug={c.slug} className="size-5" />
            {c.name}
          </Link>
          <span aria-hidden>·</span>
        </>
      )}
      <Link
        to="/profile/$username"
        params={{ username: author }}
        className="flex items-center gap-1.5 hover:text-foreground"
      >
        <UserAvatar username={author} className="size-5 text-[8px]" />
        <span className="font-medium">{author}</span>
      </Link>
      <VerifiedMark note={verified} />
      <ContributorBadge username={author} />
      <span aria-hidden>·</span>
      <time suppressHydrationWarning>{timeAgo(createdAt)}</time>
      <FlairBadge flair={flair} className="ml-0.5" />
    </div>
  );
}
