import { Link } from "@tanstack/react-router";

import { instrumentById, TICKER_IDS } from "@/data/instruments";
import { fmtInstrument } from "@/lib/format";
import { useQuotes } from "@/lib/quotes";

import { Change } from "./Change";

export function MarketTicker() {
  const { instrument, status } = useQuotes();
  const items = TICKER_IDS.map((id) => instrumentById(id))
    .filter((i) => !!i)
    .map(instrument);
  const row = (key: string, hidden = false) => (
    <div key={key} className="flex shrink-0 items-center" aria-hidden={hidden || undefined}>
      {items.map((i) => (
        <Link
          key={`${key}-${i.id}`}
          to="/markets/$id"
          params={{ id: i.id }}
          tabIndex={hidden ? -1 : undefined}
          className="flex items-center gap-2 border-r px-4 text-xs hover:bg-elevated/60"
        >
          <span className="font-medium text-muted-foreground">{i.symbol}</span>
          <span className="num text-foreground">{fmtInstrument(i)}</span>
          <Change pct={i.changePct} />
        </Link>
      ))}
    </div>
  );
  return (
    <div
      role="region"
      aria-label="Market ticker"
      className="flex h-8 items-stretch overflow-hidden border-b bg-surface"
    >
      <div className="z-10 flex shrink-0 items-center gap-1.5 border-r bg-surface px-3">
        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-warning">
          {status === "live"
            ? "Delayed · Yahoo"
            : status === "loading"
              ? "Loading prices…"
              : "Demo data · feed offline"}
        </span>
      </div>
      <div className="group relative flex-1 overflow-hidden">
        <div className="flex h-full w-max animate-ticker items-center group-hover:[animation-play-state:paused] motion-reduce:animate-none">
          {row("a")}
          {row("b", true)}
        </div>
      </div>
    </div>
  );
}
