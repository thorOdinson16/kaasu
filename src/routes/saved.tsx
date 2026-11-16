import { createFileRoute } from "@tanstack/react-router";

import { AppLayout } from "@/components/kaasu/AppLayout";
import { DiscussionFeed } from "@/components/kaasu/DiscussionFeed";
import { HomeRail } from "@/components/kaasu/HomeRail";
import { useKaasu } from "@/lib/store";

export const Route = createFileRoute("/saved")({
  head: () => ({ meta: [{ title: "Saved — Kaasu" }] }),
  component: Saved,
});

function Saved() {
  const { posts, state, authMode } = useKaasu();
  const list = posts.filter((p) => state.bookmarks.includes(p.id));
  return (
    <AppLayout right={<HomeRail />}>
      <h1 className="font-display text-2xl font-bold tracking-tight sm:text-[28px]">Saved</h1>
      <p className="mb-4 mt-1 text-sm text-muted-foreground">
        Discussions and research you've bookmarked.
        {authMode === "supabase" ? "" : " Saved in the local database."}
      </p>
      <DiscussionFeed
        posts={list}
        empty="Nothing saved yet. Use the bookmark button on any post to keep it here."
      />
    </AppLayout>
  );
}
