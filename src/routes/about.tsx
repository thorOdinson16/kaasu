import { createFileRoute, Link } from "@tanstack/react-router";

import { Page } from "@/components/kaasu/Page";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/about")({
  head: () => ({ meta: [{ title: "About Kaasu — The Heart of Markets" }] }),
  component: About,
});

const STEPS = [
  [
    "01 · Discover",
    "Problem hypothesis",
    "People interested in markets may find it hard to discover and join organised discussions tied to company information, market news and financial developments.",
  ],
  [
    "02 · Research",
    "Customers and alternatives",
    "Initial groups: finance students, retail investors, equity research enthusiasts and active market participants. Alternatives include social media, trading platforms, news sites and private groups. No customer research has been done yet.",
  ],
  [
    "03 · Build and test",
    "One focused workflow",
    "Discover a company → open its discussion page → read a post → comment → follow the company. Tested with fictional demo content only.",
  ],
  [
    "04 · Monetise",
    "Assumptions, not evidence",
    "A free community, with proposed Plus and Pro plans. Prices are hypotheses. Data licensing, moderation and acquisition costs are not yet estimated.",
  ],
  [
    "05 · Reach customers",
    "India-first experiment",
    "Plan: seed finance-student and retail-investor groups and invite them to contribute. No acquisition results exist.",
  ],
  [
    "06 · Pitch",
    "What's tested and what isn't",
    "Tested: the prototype flow with synthetic content. Uncertain: demand, willingness to pay, moderation load, data costs. Next: real usability tests and a small invite-only pilot.",
  ],
] as const;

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

      <div className="mt-6 rounded-lg border border-warning/40 bg-warning/10 p-4 text-sm">
        <strong className="text-warning">Be clear about what this is.</strong> A clickable prototype
        is not proof of demand. Posts, users, news and counts are synthetic, and prices are delayed
        third-party quotes. A proposed price is not proven willingness to pay.
      </div>

      <h2 className="mb-3 mt-8 font-display text-lg font-semibold">The pitch in six steps</h2>
      <div className="space-y-3">
        {STEPS.map(([n, t, d]) => (
          <section key={n} className="panel p-4">
            <div className="font-mono text-[11px] uppercase tracking-wider text-primary">{n}</div>
            <h3 className="font-display font-semibold">{t}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{d}</p>
          </section>
        ))}
      </div>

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
