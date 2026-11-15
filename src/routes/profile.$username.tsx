import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Plus } from "lucide-react";
import { useState } from "react";

import { AppLayout } from "@/components/kaasu/AppLayout";
import { DiscussionFeed } from "@/components/kaasu/DiscussionFeed";
import { CommunityIcon, UserAvatar } from "@/components/kaasu/Identity";
import { NotFoundPanel } from "@/components/kaasu/Page";
import { RichText } from "@/components/kaasu/RichText";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { communityBySlug } from "@/data/communities";
import { userByName } from "@/data/users";
import { isResearch } from "@/lib/feed";
import { fmtCompact } from "@/lib/format";
import { useKaasu } from "@/lib/store";
import { timeAgo } from "@/lib/time";

const TABS = ["Posts", "Comments", "Research"] as const;

export const Route = createFileRoute("/profile/$username")({
  head: ({ params }) => ({ meta: [{ title: `${params.username} — Kaasu` }] }),
  component: Profile,
});

function Profile() {
  const { username } = Route.useParams();
  const { posts, allComments, me, state, toggleFollowUser } = useKaasu();
  const [tab, setTab] = useState<(typeof TABS)[number]>("Posts");
  const seeded = userByName(username);
  const isMe = username === me.username;
  const myPosts = posts.filter((p) => p.author === username);
  const myComments = allComments.filter((c) => c.author === username);
  if (!seeded && !isMe && myPosts.length === 0 && myComments.length === 0) {
    return <NotFoundPanel what="Contributor" />;
  }

  const following = state.followedUsers.includes(username);
  const joined = (seeded?.communities ?? state.joined).map(communityBySlug).filter((c) => !!c);

  const rail = (
    <>
      <section className="panel p-4">
        <h2 className="font-display text-sm font-semibold">Communities</h2>
        <ul className="mt-3 space-y-2">
          {joined.map((c) => (
            <li key={c.slug}>
              <Link
                to="/community/$slug"
                params={{ slug: c.slug }}
                className="flex items-center gap-2 text-sm hover:underline"
              >
                <CommunityIcon slug={c.slug} className="size-6" /> {c.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section className="panel p-4">
        <h2 className="font-display text-sm font-semibold">Disclosures</h2>
        {seeded && seeded.disclosures.length > 0 ? (
          <ul className="mt-2 space-y-2 text-sm">
            {seeded.disclosures.map((d) => (
              <li key={d.text}>
                {d.text}{" "}
                <span className="text-[11px] text-muted-foreground">
                  ({d.verified ? "verified" : "self-reported, not verified"})
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">No disclosures shared.</p>
        )}
        <p className="mt-3 text-[11px] text-muted-foreground">
          Badges are participation achievements, not professional or regulatory qualifications.
        </p>
      </section>
    </>
  );

  return (
    <AppLayout right={rail}>
      <header className="panel p-4 sm:p-5">
        <div className="flex flex-wrap items-start gap-4">
          <UserAvatar username={username} className="size-16 text-lg" />
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-xl font-bold sm:text-2xl">
              {seeded?.displayName ?? username}
            </h1>
            <div className="text-xs text-muted-foreground">
              @{username} · fictional demo contributor{seeded ? ` · joined ${seeded.joined}` : ""}
            </div>
            {seeded && (
              <div className="mt-2 flex flex-wrap gap-1">
                {seeded.badges.map((b) => (
                  <Badge key={b} variant="accent">
                    {b}
                  </Badge>
                ))}
              </div>
            )}
          </div>
          {!isMe && (
            <Button
              variant={following ? "selected" : "default"}
              onClick={() => toggleFollowUser(username)}
              aria-pressed={following}
            >
              {following ? <Check /> : <Plus />} {following ? "Following" : "Follow"}
            </Button>
          )}
        </div>
        {seeded && (
          <>
            <p className="mt-3 text-sm">{seeded.bio}</p>
            <div className="mt-3 flex flex-wrap gap-1">
              {seeded.interests.map((i) => (
                <Badge key={i} variant="flair">
                  {i}
                </Badge>
              ))}
            </div>
            <div className="num mt-3 flex gap-5 text-xs text-muted-foreground">
              <span>
                <span className="text-foreground">{fmtCompact(seeded.followers)}</span> followers
              </span>
              <span>
                <span className="text-foreground">{fmtCompact(seeded.following)}</span> following
              </span>
              <span>
                <span className="text-foreground">{myPosts.length}</span> posts
              </span>
            </div>
          </>
        )}
      </header>

      <div className="mt-3 flex gap-1" role="tablist">
        {TABS.map((t) => (
          <Button
            key={t}
            size="sm"
            role="tab"
            aria-selected={tab === t}
            variant={tab === t ? "selected" : "subtle"}
            onClick={() => setTab(t)}
          >
            {t}
          </Button>
        ))}
      </div>
      <div className="mt-3">
        {tab === "Posts" && (
          <DiscussionFeed posts={myPosts} empty={`${username} hasn't posted yet.`} />
        )}
        {tab === "Research" && (
          <DiscussionFeed
            posts={myPosts.filter(isResearch)}
            empty={`${username} hasn't published research yet.`}
          />
        )}
        {tab === "Comments" &&
          (myComments.length === 0 ? (
            <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
              No comments yet.
            </div>
          ) : (
            <div className="panel divide-y">
              {myComments.map((c) => (
                <Link
                  key={c.id}
                  to="/discussion/$id"
                  params={{ id: c.postId }}
                  className="block px-4 py-2.5 hover:bg-elevated/50"
                >
                  <RichText text={c.body} className="line-clamp-2 text-sm" />
                  <div className="mt-0.5 text-[11px] text-muted-foreground">
                    {timeAgo(c.createdAt)}
                  </div>
                </Link>
              ))}
            </div>
          ))}
      </div>
    </AppLayout>
  );
}
