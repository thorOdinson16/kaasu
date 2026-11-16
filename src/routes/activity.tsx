import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";

import { AppLayout } from "@/components/kaasu/AppLayout";
import { DiscussionFeed } from "@/components/kaasu/DiscussionFeed";
import { HomeRail } from "@/components/kaasu/HomeRail";
import { SectionTitle } from "@/components/kaasu/Page";
import { RichText } from "@/components/kaasu/RichText";
import { Button } from "@/components/ui/button";
import { getUserComments } from "@/lib/api.functions";
import { useKaasu } from "@/lib/store";
import { timeAgo } from "@/lib/time";

export const Route = createFileRoute("/activity")({
  head: () => ({ meta: [{ title: "My activity — Kaasu" }] }),
  component: Activity,
});

function Activity() {
  const { posts, me, state, openComposer, deleteDraft, resetDemo, authMode } = useKaasu();
  const myPosts = posts.filter((p) => p.author === me.username);
  const commentsQuery = useQuery({
    queryKey: ["user-comments", me.username],
    queryFn: () => getUserComments({ data: { username: me.username } }),
  });
  const myComments = commentsQuery.data ?? [];
  const votedPosts = posts.filter((p) => state.postVotes[p.id]);

  return (
    <AppLayout right={<HomeRail />}>
      <h1 className="font-display text-2xl font-bold tracking-tight sm:text-[28px]">My activity</h1>
      <p className="mb-5 mt-1 text-sm text-muted-foreground">
        Everything you've done as <span className="font-medium text-foreground">{me.username}</span>
        {authMode === "supabase" ? "." : ". Stored in the local database."}
      </p>

      <div className="space-y-8">
        {state.drafts.length > 0 && (
          <section>
            <SectionTitle>Drafts</SectionTitle>
            <div className="panel divide-y">
              {state.drafts.map((d) => (
                <div key={d.id} className="flex items-center gap-3 px-4 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">
                      {d.title || "Untitled draft"}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      Saved {timeAgo(d.savedAt)}
                    </div>
                  </div>
                  <Button size="xs" variant="soft" onClick={() => openComposer({ draftId: d.id })}>
                    Continue
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="subtle"
                    aria-label="Delete draft"
                    onClick={() => deleteDraft(d.id)}
                  >
                    <Trash2 />
                  </Button>
                </div>
              ))}
            </div>
          </section>
        )}

        <section>
          <SectionTitle>Your posts ({myPosts.length})</SectionTitle>
          <DiscussionFeed
            posts={myPosts}
            empty="You haven't posted yet. Share a question, an observation or an analysis."
          />
        </section>

        <section>
          <SectionTitle>Your comments ({myComments.length})</SectionTitle>
          {myComments.length === 0 ? (
            <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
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
          )}
        </section>

        <section>
          <SectionTitle>Posts you voted on ({votedPosts.length})</SectionTitle>
          <DiscussionFeed posts={votedPosts} empty="No votes yet." />
        </section>

        {/* Real accounts delete themselves from Settings; this shortcut is for the local demo. */}
        {authMode !== "supabase" && (
          <section className="panel p-4">
            <h2 className="font-display text-sm font-semibold">Reset demo</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Deletes your user and everything you created or saved, then starts a fresh guest
              session.
            </p>
            <Button variant="soft" size="sm" className="mt-3" onClick={resetDemo}>
              Reset demo state
            </Button>
          </section>
        )}
      </div>
    </AppLayout>
  );
}
