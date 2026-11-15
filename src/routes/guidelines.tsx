import { createFileRoute } from "@tanstack/react-router";

import { Page } from "@/components/kaasu/Page";

export const Route = createFileRoute("/guidelines")({
  head: () => ({ meta: [{ title: "Community guidelines — Kaasu" }] }),
  component: Guidelines,
});

const SECTIONS = [
  [
    "Community guidelines",
    [
      "Argue with ideas, not people. Challenge a thesis, never the person who posted it.",
      "Give reasons and sources for strong claims. Say what would change your mind.",
      "No personalised buy or sell recommendations, and no guaranteed-return claims.",
      "No spam, pump-and-dump promotion or coordinated manipulation.",
      "Label jokes and memes with the Meme flair.",
    ],
  ],
  [
    "Disclosures",
    [
      "If you hold a position or have a financial interest in what you're discussing, say so.",
      "Disclosures are self-reported. Kaasu doesn't verify them in this prototype and marks them as unverified.",
      "Sponsored content must be labelled as sponsored.",
    ],
  ],
  [
    "Risk disclosure",
    [
      "Nothing on Kaasu is investment advice. Community opinions are not verified and popular views are not necessarily correct.",
      "Investing involves risk, including loss of capital. Do your own research or speak to a registered adviser.",
      "Contributor badges recognise participation, not professional or regulatory qualifications.",
    ],
  ],
  [
    "Data and sources",
    [
      "Posts, users, news and activity in this prototype are synthetic demo data and are labelled as such. Market prices are delayed quotes from Yahoo Finance (an unofficial source) and fall back to labelled demo prices when unavailable.",
      "Future live data will come from licensed sources and be marked as live, delayed or sample.",
      "AI-generated summaries, if added, are assistance rather than verified truth, with sources and human review.",
    ],
  ],
  [
    "Reporting and moderation",
    [
      "Use the Report option on any post or comment. Reports go to a moderation queue that moderators review.",
      "In a live product, moderators review reports against these guidelines and community rules.",
    ],
  ],
] as const;

function Guidelines() {
  return (
    <Page>
      <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
        Guidelines, disclosures and risk
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        How we keep Kaasu useful, honest and safe for a financial community.
      </p>
      <div className="mt-6 space-y-4">
        {SECTIONS.map(([title, items]) => (
          <section key={title} className="panel p-5">
            <h2 className="font-display font-semibold">{title}</h2>
            <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
              {items.map((i) => (
                <li key={i}>{i}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Page>
  );
}
