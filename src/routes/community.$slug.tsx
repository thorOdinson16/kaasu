import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

import { AppLayout } from "@/components/kaasu/AppLayout";
import { DiscussionFeed } from "@/components/kaasu/DiscussionFeed";
import { CommunityIcon, hueStyle, UserAvatar } from "@/components/kaasu/Identity";
import { NotFoundPanel } from "@/components/kaasu/Page";
import { PostComposerBar } from "@/components/kaasu/PostComposerBar";
import { JoinButton } from "@/components/kaasu/Widgets";
import { Button } from "@/components/ui/button";
import { communityBySlug } from "@/data/communities";
import { sortPosts, type CommunitySort } from "@/lib/feed";
import { fmtCompact } from "@/lib/format";
import { useKaasu } from "@/lib/store";
import { FLAIRS, type Flair } from "@/lib/types";

const SORTS: CommunitySort[] = ["Hot", "Popular", "Latest"];

export const Route = createFileRoute("/community/$slug")({
  head: ({ params }) => ({ meta: [{ title: `${params.slug} — Kaasu community` }] }),
  component: CommunityPage,
});

function CommunityPage() {
  const { slug } = Route.useParams();
  const c = communityBySlug(slug);
  const { posts, score, commentCount, state, openComposer } = useKaasu();
  const [sort, setSort] = useState<CommunitySort>("Hot");
  const [flair, setFlair] = useState<Flair | "All">("All");
  if (!c) return <NotFoundPanel what="Community" />;

  const ctx = {
    score,
    commentCount,
    joined: state.joined,
    followedCompanies: state.followedCompanies,
    followedUsers: state.followedUsers,
    now: state.now,
  };
  const mine = posts.filter((p) => p.community === c.slug);
  const list = sortPosts(mine, sort, ctx).filter((p) => flair === "All" || p.flair === flair);

  const rail = (
    <>
      <section className="panel p-4">
        <h2 className="font-display text-sm font-semibold">About</h2>
        <p className="mt-2 text-sm text-muted-foreground">{c.description}</p>
        <div className="num mt-3 text-xs text-muted-foreground">
          {fmtCompact(c.members)} members (demo) · {mine.length} posts
        </div>
      </section>
      <section className="panel p-4">
        <h2 className="font-display text-sm font-semibold">Community rules</h2>
        <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-sm text-muted-foreground">
          {c.rules.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ol>
      </section>
      <section className="panel p-4">
        <h2 className="font-display text-sm font-semibold">Moderators</h2>
        <ul className="mt-2 space-y-2">
          {c.moderators.map((m) => (
            <li key={m}>
              <Link
                to="/profile/$username"
                params={{ username: m }}
                className="flex items-center gap-2 text-sm hover:underline"
              >
                <UserAvatar username={m} className="size-6 text-[9px]" /> {m}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );

  return (
    <AppLayout right={rail}>
      <header className="panel overflow-hidden">
        <div
          style={hueStyle(c.hue)}
          className="tint-banner banner-grid h-20 sm:h-24"
          aria-hidden="true"
        />
        <div className="flex flex-wrap items-end gap-3 px-4 pb-4 sm:px-5">
          <CommunityIcon slug={c.slug} className="-mt-7 size-14 rounded-xl border-4 border-card" />
          <div className="min-w-0 flex-1 pt-2">
            <h1 className="font-display text-xl font-bold sm:text-2xl">{c.name}</h1>
            <div className="text-xs text-muted-foreground">{c.handle}</div>
          </div>
          <div className="flex gap-2">
            <JoinButton slug={c.slug} size="sm" />
            <Button size="sm" onClick={() => openComposer({ community: c.slug })}>
              Create post
            </Button>
          </div>
        </div>
      </header>

      <div className="mt-4">
        <PostComposerBar base={{ community: c.slug }} placeholder={`Post in ${c.name}…`} />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="flex gap-1" role="group" aria-label="Sort">
          {SORTS.map((s) => (
            <Button
              key={s}
              size="xs"
              variant={sort === s ? "selected" : "subtle"}
              onClick={() => setSort(s)}
              aria-pressed={sort === s}
            >
              {s}
            </Button>
          ))}
        </div>
        <div className="flex gap-1 overflow-x-auto scrollbar-none" role="group" aria-label="Flair">
          {(["All", ...FLAIRS] as const).map((f) => (
            <Button
              key={f}
              size="xs"
              variant={flair === f ? "selected" : "subtle"}
              onClick={() => setFlair(f)}
              aria-pressed={flair === f}
            >
              {f}
            </Button>
          ))}
        </div>
      </div>
      <div className="mt-3">
        <DiscussionFeed
          posts={list}
          more={{ community: c.slug }}
          showCommunity={false}
          empty="Nothing here yet with these filters. Be the first to post."
        />
      </div>
    </AppLayout>
  );
}
