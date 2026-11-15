import { Link } from "@tanstack/react-router";
import { MessageSquarePlus, Scale, TrendingDown, TrendingUp } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useKaasu } from "@/lib/store";
import type { BothSides } from "@/lib/types";

/** Balanced bull/bear view. Deliberately never declares a winner from votes. */
export function BothSidesPanel({ data, compact = false }: { data: BothSides; compact?: boolean }) {
  const { openComposer, posts } = useKaasu();
  const isCompany = data.ref.type === "company";
  const related = posts.filter((p) =>
    isCompany ? p.companies.includes(data.ref.id) : p.instruments.includes(data.ref.id),
  );
  const bulls = related.filter((p) => p.flair === "Bullish");
  const bears = related.filter((p) => p.flair === "Bearish");
  const base = isCompany ? { companies: [data.ref.id] } : { instruments: [data.ref.id] };

  const Side = ({ kind }: { kind: "bull" | "bear" }) => {
    const bull = kind === "bull";
    const points = bull ? data.bull : data.bear;
    const threads = bull ? bulls : bears;
    return (
      <div className="rounded-lg border bg-surface/50 p-4">
        <div
          className={bull ? "flex items-center gap-2 text-up" : "flex items-center gap-2 text-down"}
        >
          {bull ? <TrendingUp className="size-4" /> : <TrendingDown className="size-4" />}
          <h3 className="font-display text-sm font-semibold">
            {bull ? "Bullish perspectives" : "Bearish perspectives"}
          </h3>
        </div>
        <ul className="mt-3 space-y-3">
          {points.map((p) => (
            <li key={p.point} className="text-sm">
              <div className="font-medium">“{p.point}”</div>
              {!compact && <div className="mt-0.5 text-muted-foreground">{p.detail}</div>}
            </li>
          ))}
        </ul>
        {threads.length > 0 && (
          <div className="mt-3 space-y-1 border-t pt-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Community theses
            </div>
            {threads.map((t) => (
              <Link
                key={t.id}
                to="/discussion/$id"
                params={{ id: t.id }}
                className="block text-sm text-info hover:underline"
              >
                {t.title}
              </Link>
            ))}
          </div>
        )}
        <Button
          size="xs"
          variant="soft"
          className="mt-3"
          onClick={() =>
            openComposer({
              ...base,
              mode: "analysis",
              flair: bull ? "Bullish" : "Bearish",
              title: `${bull ? "Bull" : "Bear"} case: ${data.topic} — `,
            })
          }
        >
          <MessageSquarePlus />{" "}
          {bull ? "Add a bullish argument" : "Challenge with a bearish argument"}
        </Button>
      </div>
    );
  };

  return (
    <section className="panel p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Scale className="size-4 text-primary" />
            <h2 className="font-display font-semibold">Both Sides of the Market · {data.topic}</h2>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Illustrative arguments, not investment recommendations. Kaasu never declares a winning
            side based on votes.
          </p>
        </div>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <Side kind="bull" />
        <Side kind="bear" />
      </div>
      {!compact && (
        <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Shared assumptions
            </div>
            <ul className="mt-1 list-disc pl-5 text-muted-foreground">
              {data.assumptions.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Relevant sources
            </div>
            <ul className="mt-1 list-disc pl-5 text-muted-foreground">
              {data.sources.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
