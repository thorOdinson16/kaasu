import { describe, expect, it } from "vitest";

import type { Post } from "@/lib/types";

import {
  FEED_TABS,
  filterFeed,
  isFollowing,
  isResearch,
  sortPosts,
  tabFromSlug,
  tabSlug,
  type FeedContext,
} from "./feed";
import { fmtCompact, fmtCr, fmtInstrument, fmtPct, fmtPrice, unitSuffix } from "./format";
import { tagTarget } from "./links";
import { runSearch } from "./search";
import { generateSeries, sparkline, TIMEFRAMES } from "./series";
import { SEED_NOW, hoursAgo, timeAgo } from "./time";

const post = (id: string, over: Partial<Post> = {}): Post => ({
  id,
  author: "someone",
  community: "indian-markets",
  flair: "Discussion",
  title: `Post ${id}`,
  body: "body",
  tags: [],
  companies: [],
  instruments: [],
  votes: 1,
  saves: 0,
  createdAt: hoursAgo(5),
  ...over,
});

const ctx = (over: Partial<FeedContext> = {}): FeedContext => ({
  score: (p) => p.votes,
  commentCount: () => 1,
  joined: [],
  followedCompanies: [],
  followedUsers: [],
  now: SEED_NOW,
  ...over,
});

describe("formatting", () => {
  it("formats prices and percentages", () => {
    expect(fmtPrice(1234.5)).toBe("1,234.50");
    expect(fmtPrice(24318.4, 0)).toBe("24,318");
    expect(fmtPct(1.234)).toBe("+1.23%");
    expect(fmtPct(-0.4)).toBe("-0.40%");
    expect(fmtPct(0)).toBe("+0.00%");
  });
  it("abbreviates counts", () => {
    expect(fmtCompact(999)).toBe("999");
    expect(fmtCompact(1500)).toBe("1.5k");
    expect(fmtCompact(2_400_000)).toBe("2.4M");
  });
  it("formats rupee crore amounts", () => {
    expect(fmtCr(1234)).toBe("₹1,234 Cr");
    expect(fmtCr(871_054.5)).toBe("₹8.71L Cr");
  });
  it("puts the right symbol on each kind of instrument", () => {
    expect(fmtInstrument({ id: "gold", price: 2650, unit: "$/oz" })).toBe("$2,650.00");
    expect(fmtInstrument({ id: "btc", price: 68420, unit: "$" })).toBe("$68,420.00");
    expect(fmtInstrument({ id: "usdinr", price: 83.94 })).toBe("₹83.94");
    expect(fmtInstrument({ id: "in10y", price: 6.84, unit: "%" })).toBe("6.84%");
    expect(fmtInstrument({ id: "nifty50", price: 24318.4 })).toBe("24,318.40");
    expect(unitSuffix("$/oz")).toBe("/oz");
    expect(unitSuffix("$")).toBe("");
    expect(unitSuffix(undefined)).toBe("");
  });
});

describe("relative time", () => {
  it("ages seeded content against the seed clock and new content against now", () => {
    expect(timeAgo(hoursAgo(0.01))).toBe("just now");
    expect(timeAgo(hoursAgo(3))).toBe("3h ago");
    expect(timeAgo(hoursAgo(26))).toBe("1d ago");
    expect(timeAgo(hoursAgo(24 * 65))).toBe("2mo ago");
    const now = SEED_NOW + 10 * 86_400_000;
    expect(timeAgo(now - 90_000, now)).toBe("1m ago");
  });
});

describe("feed ranking", () => {
  const posts = [
    post("old-popular", { votes: 500, createdAt: hoursAgo(200) }),
    post("fresh", { votes: 5, createdAt: hoursAgo(1) }),
    post("question", { flair: "Question", votes: 50, createdAt: hoursAgo(10) }),
    post("research", { flair: "Analysis", votes: 20, createdAt: hoursAgo(20) }),
    post("tcs", { companies: ["TCS"], votes: 2, createdAt: hoursAgo(30) }),
  ];
  const ids = (list: Post[]) => list.map((p) => p.id);

  it("has the six tabs with stable slugs", () => {
    expect([...FEED_TABS]).toEqual([
      "For You",
      "Popular",
      "Latest",
      "Following",
      "Research",
      "Unanswered",
    ]);
    expect(tabSlug("For You")).toBe("for-you");
    expect(tabFromSlug("popular")).toBe("Popular");
    expect(tabFromSlug("nonsense")).toBe("For You");
    expect(tabFromSlug(undefined)).toBe("For You");
  });

  it("sorts Popular by score and Latest by time", () => {
    expect(ids(filterFeed(posts, "Popular", ctx()))[0]).toBe("old-popular");
    expect(ids(filterFeed(posts, "Latest", ctx()))[0]).toBe("fresh");
  });

  it("filters Following to followed companies and authors", () => {
    expect(ids(filterFeed(posts, "Following", ctx()))).toEqual([]);
    expect(ids(filterFeed(posts, "Following", ctx({ followedCompanies: ["TCS"] })))).toEqual([
      "tcs",
    ]);
    expect(isFollowing(posts[0]!, ctx({ followedUsers: ["someone"] }))).toBe(true);
  });

  it("finds research and unanswered posts", () => {
    expect(isResearch(posts[3]!)).toBe(true);
    expect(isResearch(posts[0]!)).toBe(false);
    expect(ids(filterFeed(posts, "Research", ctx()))).toEqual(["research"]);
    expect(filterFeed(posts, "Unanswered", ctx())).toEqual([]);
    expect(filterFeed(posts, "Unanswered", ctx({ commentCount: () => 0 }))).toHaveLength(
      posts.length,
    );
  });

  it("boosts joined communities and followed companies in For You", () => {
    const a = post("a", { community: "forex", votes: 10, createdAt: hoursAgo(2) });
    const b = post("b", { community: "indian-markets", votes: 10, createdAt: hoursAgo(2) });
    expect(ids(filterFeed([a, b], "For You", ctx({ joined: ["indian-markets"] })))).toEqual([
      "b",
      "a",
    ]);
  });

  it("floats posts you just published to the top of your feeds", () => {
    const now = Date.now();
    const mine = post("mine", { local: true, createdAt: now - 60_000, votes: 1 });
    const list = filterFeed([...posts, mine], "For You", ctx({ now }));
    expect(list[0]?.id).toBe("mine");
  });

  it("sorts community lists", () => {
    expect(ids(sortPosts(posts, "Popular", ctx()))[0]).toBe("old-popular");
    expect(ids(sortPosts(posts, "Latest", ctx()))[0]).toBe("fresh");
    expect(ids(sortPosts(posts, "Hot", ctx())).length).toBe(posts.length);
  });
});

describe("search", () => {
  it("finds companies, markets, communities and news by name or ticker", () => {
    const r = runSearch("Reliance", []);
    expect(r.companies.map((c) => c.symbol)).toContain("RELIANCE");
    expect(runSearch("nifty 50", []).markets.some((m) => m.id === "nifty50")).toBe(true);
    expect(runSearch("gold prices", []).markets.some((m) => m.id === "gold")).toBe(true);
    expect(
      runSearch("Indian Markets", []).communities.some((c) => c.slug === "indian-markets"),
    ).toBe(true);
  });
  it("matches discussions loosely and handles empty input", () => {
    const posts = [
      post("a", { title: "HDFC Bank quarterly results preview" }),
      post("b", { title: "Gold outlook" }),
    ];
    expect(runSearch("hdfc bank results", posts).discussions.map((p) => p.id)).toEqual(["a"]);
    const empty = runSearch("   ", posts);
    expect(empty.companies).toEqual([]);
    expect(empty.discussions).toEqual([]);
  });
  it("expands known synonyms", () => {
    expect(
      runSearch("US Federal Reserve", [post("f", { tags: ["FederalReserve"], title: "Rates" })])
        .discussions,
    ).toHaveLength(1);
  });
});

describe("tag routing", () => {
  it("links company tickers, instruments, and falls back to search", () => {
    expect(tagTarget("RELIANCE")).toEqual({ kind: "stock", symbol: "RELIANCE" });
    expect(tagTarget("GOLD")).toEqual({ kind: "instrument", id: "gold" });
    expect(tagTarget("Valuation")).toEqual({ kind: "search", q: "Valuation" });
  });
});

describe("illustrative price series", () => {
  it("is deterministic, ends on the quote, and respects the timeframe", () => {
    for (const tf of TIMEFRAMES) {
      const a = generateSeries("TCS", 2400, tf);
      const b = generateSeries("TCS", 2400, tf);
      expect(a).toEqual(b);
      expect(a.at(-1)?.close).toBe(2400);
      expect(
        a.every((c) => c.high >= Math.max(c.open, c.close) && c.low <= Math.min(c.open, c.close)),
      ).toBe(true);
    }
    expect(generateSeries("TCS", 2400, "1D").length).toBeGreaterThan(
      generateSeries("TCS", 2400, "1M").length,
    );
    expect(generateSeries("TCS", 2400, "1M")).not.toEqual(generateSeries("INFY", 2400, "1M"));
  });
  it("makes sparklines that end on the quote", () => {
    const s = sparkline("TCS", 2400, 1.5);
    expect(s.at(-1)?.v).toBe(2400);
    expect(s.length).toBeGreaterThan(10);
  });
});
