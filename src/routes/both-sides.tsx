import { createFileRoute } from "@tanstack/react-router";

import { BothSidesPanel } from "@/components/kaasu/BothSidesPanel";
import { Page } from "@/components/kaasu/Page";
import { bothSides } from "@/data/both-sides";

export const Route = createFileRoute("/both-sides")({
  head: () => ({ meta: [{ title: "Both Sides of the Market — Kaasu" }] }),
  component: BothSidesPage,
});

function BothSidesPage() {
  return (
    <Page wide>
      <h1 className="font-display text-2xl font-bold tracking-tight sm:text-[28px]">
        Both Sides of the Market
      </h1>
      <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
        For every company or market topic, read the bullish and bearish perspectives side by side,
        with assumptions and sources. Votes never decide a winner. Arguments are illustrative, not
        investment recommendations.
      </p>
      <div className="mt-5 space-y-4">
        {bothSides.map((b) => (
          <BothSidesPanel key={b.ref.id} data={b} />
        ))}
      </div>
    </Page>
  );
}
