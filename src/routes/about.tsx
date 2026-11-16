import { createFileRoute, Link } from "@tanstack/react-router";

import { Page } from "@/components/kaasu/Page";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/about")({
  head: () => ({ meta: [{ title: "About Kaasu — The Heart of Markets" }] }),
  component: About,
});

function About() {
  return (
    <Page>
      <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
        Kaasu — The Heart of Markets
      </h1>
      <p className="mt-2 text-muted-foreground">
        Every market. Every perspective. One community. Kaasu is a discussion-first network for
        people who follow, study and debate financial markets, starting with India.
      </p>
      <p className="mt-3 font-display font-semibold">
        The conversation is the product. Financial information is the context. The community is the
        value.
      </p>

      <div className="mt-8 flex flex-wrap gap-2">
        <Button asChild>
          <Link to="/" search={{ tab: undefined }}>
            Open the feed
          </Link>
        </Button>
        <Button asChild variant="soft">
          <Link to="/guidelines">Community guidelines</Link>
        </Button>
        <Button asChild variant="soft">
          <Link to="/pricing">Pricing</Link>
        </Button>
      </div>
    </Page>
  );
}
