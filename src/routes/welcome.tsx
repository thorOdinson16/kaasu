import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { toast } from "sonner";

import { CommunityCard } from "@/components/kaasu/CommunityCard";
import { Page } from "@/components/kaasu/Page";
import { Button } from "@/components/ui/button";
import { communities } from "@/data/communities";
import { useKaasu } from "@/lib/store";

export const Route = createFileRoute("/welcome")({
  head: () => ({ meta: [{ title: "Choose what you follow — Kaasu" }] }),
  component: Welcome,
});

/** Where new accounts choose their communities. Nobody is joined to anything automatically. */
function Welcome() {
  const { posts, state } = useKaasu();
  const joined = state.joined.length;

  // The email confirmation link lands here as /welcome?confirmed=1, already signed in.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("confirmed") !== "1") return;
    toast.success("Email confirmed. You're signed in.");
    url.searchParams.delete("confirmed");
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }, []);

  return (
    <Page wide>
      <h1 className="font-display text-2xl font-bold tracking-tight sm:text-[28px]">
        What do you want to follow?
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Join the communities you care about and your feed leans toward them. You can change this any
        time, and the feed works without it.
      </p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {communities.map((c) => (
          <CommunityCard
            key={c.slug}
            community={c}
            posts={posts.filter((p) => p.community === c.slug).length}
          />
        ))}
      </div>
      <div className="sticky bottom-4 mt-6 flex items-center justify-between gap-3 rounded-lg border bg-card/95 px-4 py-3 backdrop-blur">
        <span className="text-sm text-muted-foreground" aria-live="polite">
          {joined === 0 ? "Nothing chosen yet" : `${joined} joined`}
        </span>
        <Button asChild>
          <Link to="/" search={{ tab: undefined }}>
            {joined === 0 ? "Skip for now" : "Done"}
          </Link>
        </Button>
      </div>
    </Page>
  );
}
