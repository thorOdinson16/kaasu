import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { toast } from "sonner";

import { AppLayout } from "@/components/kaasu/AppLayout";
import { DiscussionFeed } from "@/components/kaasu/DiscussionFeed";
import { HomeRail } from "@/components/kaasu/HomeRail";
import { PostComposerBar } from "@/components/kaasu/PostComposerBar";
import { FEED_TABS, filterFeed, tabFromSlug, tabSlug } from "@/lib/feed";
import { useKaasu } from "@/lib/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  validateSearch: (s: Record<string, unknown>): { tab?: string | undefined } => ({
    tab: typeof s["tab"] === "string" ? s["tab"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Kaasu — The market is talking" },
      {
        name: "description",
        content:
          "A discussion-first community for Indian and global markets: stocks, macro, commodities, IPOs and more.",
      },
      { property: "og:title", content: "Kaasu — The market is talking" },
      {
        property: "og:description",
        content: "Explore ideas, opinions and conversations from across the financial world.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

function Home() {
  // The email confirmation link lands here as /?confirmed=1, already signed in.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("confirmed") !== "1") return;
    toast.success("Email confirmed. You're signed in.");
    url.searchParams.delete("confirmed");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }, []);
  const { tab: slug } = Route.useSearch();
  const tab = tabFromSlug(slug);
  const { posts, score, commentCount, state } = useKaasu();
  const list = filterFeed(posts, tab, {
    score,
    commentCount,
    joined: state.joined,
    followedCompanies: state.followedCompanies,
    followedUsers: state.followedUsers,
    now: state.now,
  });

  return (
    <AppLayout right={<HomeRail />}>
      <div className="mb-4">
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-[28px]">
          The market is talking.
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Explore ideas, opinions and conversations from across the financial world.
        </p>
      </div>
      <PostComposerBar />
      <div className="sticky top-[5.5rem] z-20 -mx-1 mt-4 bg-background/95 px-1 py-2 backdrop-blur">
        <div className="flex gap-1 overflow-x-auto scrollbar-none" role="tablist" aria-label="Feed">
          {FEED_TABS.map((t) => (
            <Link
              key={t}
              to="/"
              search={{ tab: t === "For You" ? undefined : tabSlug(t) }}
              role="tab"
              aria-selected={tab === t}
              resetScroll={false}
              className={cn(
                "shrink-0 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                tab === t
                  ? "bg-elevated text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t}
            </Link>
          ))}
        </div>
      </div>
      <div className="mb-2 flex items-center justify-between px-1 text-[11px] text-muted-foreground">
        <span>
          {list.length} discussions · {tab}
        </span>
        <span className="font-mono uppercase tracking-wider">
          Demo posts · fictional contributors
        </span>
      </div>
      <DiscussionFeed
        posts={list}
        empty={
          tab === "Following" ? (
            <>
              You're not following any companies or contributors yet. Follow a company from its
              page, or a contributor from their profile, and their discussions will show up here.
            </>
          ) : tab === "Unanswered" ? (
            "Every question has at least one reply. Nice."
          ) : undefined
        }
      />
    </AppLayout>
  );
}
