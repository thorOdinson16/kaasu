import type { Post } from "@/lib/types";
import { SEED_NOW } from "@/lib/time";

export const FEED_TABS = [
  "For You",
  "Popular",
  "Latest",
  "Following",
  "Research",
  "Unanswered",
] as const;
export type FeedTab = (typeof FEED_TABS)[number];

export const tabSlug = (t: FeedTab) => t.toLowerCase().replace(" ", "-");
export const tabFromSlug = (s?: string): FeedTab =>
  FEED_TABS.find((t) => tabSlug(t) === s) ?? "For You";

export interface FeedContext {
  score: (p: Post) => number;
  commentCount: (id: string) => number;
  joined: string[];
  followedCompanies: string[];
  followedUsers: string[];
  now?: number;
}

// Seed posts age against the fixed seed clock; posts made on this device against the real one.
const ageHours = (p: Post, now: number) =>
  Math.max(0, ((p.local ? now : SEED_NOW) - p.createdAt) / 3_600_000);

/** Hot ranking: score decays with age, like most community feeds. */
export function hot(p: Post, ctx: FeedContext, now: number) {
  return Math.max(ctx.score(p), 1) / Math.pow(ageHours(p, now) + 2, 0.8);
}

export function isFollowing(p: Post, ctx: FeedContext) {
  return (
    ctx.followedUsers.includes(p.author) ||
    p.companies.some((c) => ctx.followedCompanies.includes(c))
  );
}

export function isResearch(p: Post) {
  return !!p.research || p.flair === "Analysis";
}

/** Fresh posts you just published float to the top so you can confirm they landed. */
function pinFresh(list: Post[], now: number) {
  const fresh = list.filter((p) => p.local && now - p.createdAt < 2 * 3_600_000);
  return [...fresh, ...list.filter((p) => !fresh.includes(p))];
}

export function filterFeed(posts: Post[], tab: FeedTab, ctx: FeedContext): Post[] {
  const now = ctx.now ?? Date.now();
  const list = posts;
  switch (tab) {
    case "Popular":
      return [...list].sort((a, b) => ctx.score(b) - ctx.score(a));
    case "Latest":
      return [...list].sort((a, b) => b.createdAt - a.createdAt);
    case "Following":
      return pinFresh(
        list.filter((p) => isFollowing(p, ctx)).sort((a, b) => b.createdAt - a.createdAt),
        now,
      );
    case "Research":
      return pinFresh(
        list.filter(isResearch).sort((a, b) => hot(b, ctx, now) - hot(a, ctx, now)),
        now,
      );
    case "Unanswered":
      return list
        .filter((p) => ctx.commentCount(p.id) === 0)
        .sort((a, b) => b.createdAt - a.createdAt);
    case "For You":
    default: {
      const boost = (p: Post) =>
        1 + (ctx.joined.includes(p.community) ? 0.6 : 0) + (isFollowing(p, ctx) ? 1 : 0);
      return pinFresh(
        [...list].sort((a, b) => hot(b, ctx, now) * boost(b) - hot(a, ctx, now) * boost(a)),
        now,
      );
    }
  }
}

export type CommunitySort = "Hot" | "Popular" | "Latest";
export function sortPosts(posts: Post[], sort: CommunitySort, ctx: FeedContext) {
  const now = ctx.now ?? Date.now();
  if (sort === "Popular")
    return pinFresh(
      [...posts].sort((a, b) => ctx.score(b) - ctx.score(a)),
      now,
    );
  if (sort === "Latest") return [...posts].sort((a, b) => b.createdAt - a.createdAt);
  return pinFresh(
    [...posts].sort((a, b) => hot(b, ctx, now) - hot(a, ctx, now)),
    now,
  );
}
