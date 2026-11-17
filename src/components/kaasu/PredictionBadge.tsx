import { Target } from "lucide-react";

import { companyBySymbol } from "@/data/companies";
import { fmtPrice } from "@/lib/format";
import type { Prediction } from "@/lib/types";
import { cn } from "@/lib/utils";

/** A dated price call and how it turned out. Judged at the first price available after the date. */
export function PredictionBadge({ p, compact = false }: { p: Prediction; compact?: boolean }) {
  const name = companyBySymbol(p.symbol)?.name ?? p.symbol;
  const date = new Date(`${p.dueDate}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const tone =
    p.outcome === "hit"
      ? "border-up/40 bg-up/10 text-up"
      : p.outcome === "miss"
        ? "border-down/40 bg-down/10 text-down"
        : "border-border bg-elevated text-foreground";
  return (
    <div className={cn("rounded-md border px-3 py-2 text-xs", tone)}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
        <Target className="size-3.5 shrink-0" aria-hidden />
        <span className="font-semibold">
          Prediction: {name} {p.direction === "above" ? "above" : "below"}{" "}
          <span className="num">₹{fmtPrice(p.target)}</span> by {date}
        </span>
        <span className="font-semibold uppercase tracking-wide">
          {p.outcome === "pending" ? "Pending" : p.outcome === "hit" ? "Hit" : "Missed"}
        </span>
      </div>
      {!compact && (
        <div className="mt-0.5 text-muted-foreground">
          {p.priceAtCall !== null && <>Price when posted ₹{fmtPrice(p.priceAtCall)}. </>}
          {p.outcome !== "pending" && p.resolvedPrice !== null && (
            <>Checked at ₹{fmtPrice(p.resolvedPrice)} once the date passed. </>
          )}
          Opinion, not advice.
        </div>
      )}
    </div>
  );
}
