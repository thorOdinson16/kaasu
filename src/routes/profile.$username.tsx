import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AppLayout } from "@/components/kaasu/AppLayout";
import { DiscussionFeed } from "@/components/kaasu/DiscussionFeed";
import { CommunityIcon, UserAvatar } from "@/components/kaasu/Identity";
import { NotFoundPanel } from "@/components/kaasu/Page";
import { RichText } from "@/components/kaasu/RichText";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { communityBySlug } from "@/data/communities";
import { userByName } from "@/data/users";
import { getProfile, getUserComments } from "@/lib/api.functions";
import { isResearch } from "@/lib/feed";
import { fmtCompact } from "@/lib/format";
import { VerifiedMark } from "@/components/kaasu/VerifiedMark";
import { useKaasu } from "@/lib/store";
import { timeAgo } from "@/lib/time";

const TABS = ["Posts", "Comments", "Research"] as const;

export const Route = createFileRoute("/profile/$username")({
  head: ({ params }) => ({ meta: [{ title: `${params.username} — Kaasu` }] }),
  component: Profile,
});

function Profile() {
  const { username } = Route.useParams();
  const { posts, me, state, toggleFollowUser, setBlock } = useKaasu();
  const [tab, setTab] = useState<(typeof TABS)[number]>("Posts");
  const seeded = userByName(username);
  const isMe = username.toLowerCase() === me.username.toLowerCase();
  const profile = useQuery({
    queryKey: ["profile", username],
    queryFn: () => getProfile({ data: { username } }),
  });
  const comments = useQuery({
    queryKey: ["user-comments", username],
    queryFn: () => getUserComments({ data: { username } }),
    enabled: tab === "Comments",
  });
  const p = profile.data;

  if (profile.isLoading && !seeded) {
    return (
      <AppLayout>
        <p className="py-10 text-center text-sm text-muted-foreground">Loading profile…</p>
      </AppLayout>
    );
  }
  if (!seeded && !p) return <NotFoundPanel what="Contributor" />;

  const myPosts = posts.filter((x) => x.author.toLowerCase() === username.toLowerCase());
  const following = state.followedUsers.includes(username);
  const relationship = state.blocked[username];
  const displayName = seeded?.displayName ?? p?.displayName ?? username;
  const bio = seeded?.bio ?? p?.bio ?? "";
  const interests = seeded?.interests ?? p?.interests ?? [];
  const disclosures = seeded?.disclosures ?? p?.disclosures ?? [];
  const followers = seeded?.followers ?? p?.followers ?? 0;
  const followingCount = seeded?.following ?? p?.following ?? 0;
  const joined = (seeded?.communities ?? (isMe ? state.joined : []))
    .map(communityBySlug)
    .filter((c) => !!c);

  const block = (kind: "block" | "mute" | "none") =>
    setBlock(username, kind)
      .then(() =>
        toast(kind === "none" ? `Undone for ${username}` : `${username} ${kind}d`, {
          description:
            kind === "block"
              ? "Their posts and comments are hidden and they can't notify you."
              : kind === "mute"
                ? "Their posts and comments are hidden from you."
                : undefined,
        }),
      )
      .catch((e: unknown) =>
        toast.error("Couldn't update that", {
          description: e instanceof Error ? e.message : undefined,
        }),
      );

  const rail = (
    <>
      {joined.length > 0 && (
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
      )}
      <section className="panel p-4">
        <h2 className="font-display text-sm font-semibold">Disclosures</h2>
        {disclosures.length > 0 ? (
          <ul className="mt-2 space-y-2 text-sm">
            {disclosures.map((d) => (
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
            <h1 className="font-display text-xl font-bold sm:text-2xl">{displayName}</h1>
            <div className="text-xs text-muted-foreground">
              @{username}
              {seeded
                ? ` · fictional demo contributor · joined ${seeded.joined}`
                : p
                  ? ` · member since ${new Date(p.joinedAt).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}`
                  : ""}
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
            {p && !seeded && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                <VerifiedMark note={p.verifiedNote ?? undefined} />
                <Badge variant="accent" title={`${p.reputation} upvotes from other people`}>
                  {p.level}
                </Badge>
                {p.predictions.hit + p.predictions.miss > 0 && (
                  <span className="text-muted-foreground" title="Calls judged after their date">
                    Predictions: {p.predictions.hit} hit of {p.predictions.hit + p.predictions.miss}
                    {p.predictions.pending > 0 && ` · ${p.predictions.pending} pending`}
                  </span>
                )}
              </div>
            )}
          </div>
          {!isMe && (
            <div className="flex flex-wrap gap-2">
              <Button
                variant={following ? "selected" : "default"}
                onClick={() => toggleFollowUser(username)}
                aria-pressed={following}
              >
                {following ? <Check /> : <Plus />} {following ? "Following" : "Follow"}
              </Button>
              {!seeded && (
                <>
                  <Button
                    variant="subtle"
                    onClick={() => block(relationship === "mute" ? "none" : "mute")}
                  >
                    {relationship === "mute" ? "Unmute" : "Mute"}
                  </Button>
                  <Button
                    variant="subtle"
                    onClick={() => block(relationship === "block" ? "none" : "block")}
                  >
                    {relationship === "block" ? "Unblock" : "Block"}
                  </Button>
                </>
              )}
            </div>
          )}
          {isMe && (
            <Button variant="soft" asChild>
              <Link to="/settings">Edit profile</Link>
            </Button>
          )}
        </div>
        {bio && <p className="mt-3 text-sm">{bio}</p>}
        {interests.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1">
            {interests.map((i) => (
              <Badge key={i} variant="flair">
                {i}
              </Badge>
            ))}
          </div>
        )}
        <div className="num mt-3 flex gap-5 text-xs text-muted-foreground">
          <span>
            <span className="text-foreground">{fmtCompact(followers)}</span> followers
          </span>
          <span>
            <span className="text-foreground">{fmtCompact(followingCount)}</span> following
          </span>
          <span>
            <span className="text-foreground">{p?.posts ?? myPosts.length}</span> posts
          </span>
        </div>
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
          <DiscussionFeed
            posts={myPosts}
            more={{ author: username }}
            empty={`${username} hasn't posted yet.`}
          />
        )}
        {tab === "Research" && (
          <DiscussionFeed
            posts={myPosts.filter(isResearch)}
            more={{ author: username }}
            empty={`${username} hasn't published research yet.`}
          />
        )}
        {tab === "Comments" &&
          (comments.isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Loading comments…</p>
          ) : (comments.data ?? []).length === 0 ? (
            <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
              No comments yet.
            </div>
          ) : (
            <div className="panel divide-y">
              {(comments.data ?? []).map((c) => (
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
