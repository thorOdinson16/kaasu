import { createFileRoute, Link } from "@tanstack/react-router";

import { Change } from "@/components/kaasu/Change";
import { PriceBadge } from "@/components/kaasu/PriceBadge";
import { Page } from "@/components/kaasu/Page";
import { Sparkline } from "@/components/kaasu/Sparkline";
import { useQuotes } from "@/lib/quotes";
import { fmtInstrument, fmtPrice, unitSuffix } from "@/lib/format";
import { cn } from "@/lib/utils";

const VIEWS = [
  ["all", "All"],
  ["index", "Indices"],
  ["equities", "Equities"],
  ["commodity", "Commodities"],
  ["forex", "Forex"],
  ["bond", "Bonds"],
  ["crypto", "Crypto"],
  ["global", "Global Economy"],
] as const;

export const Route = createFileRoute("/markets/")({
  validateSearch: (s: Record<string, unknown>): { view?: string | undefined } => ({
    view: typeof s["view"] === "string" ? s["view"] : undefined,
  }),
  head: () => ({ meta: [{ title: "Markets — Kaasu" }] }),
  component: Markets,
});

function Markets() {
  const { view: v } = Route.useSearch();
  const view = VIEWS.find(([k]) => k === v)?.[0] ?? "all";
  const showCompanies = view === "all" || view === "equities";
  const quotes = useQuotes();
  const rows = quotes.instruments.filter((i) =>
    view === "all"
      ? true
      : view === "equities"
        ? false
        : view === "global"
          ? i.region === "Global"
          : i.kind === view,
  );

  return (
    <Page wide>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-[28px]">Markets</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Context for the conversation. Open any instrument to see its discussions.
          </p>
        </div>
        <PriceBadge live={quotes.anyLive} />
      </div>
      <div className="mb-4 flex gap-1 overflow-x-auto scrollbar-none" role="tablist">
        {VIEWS.map(([k, label]) => (
          <Link
            key={k}
            to="/markets"
            search={{ view: k === "all" ? undefined : k }}
            role="tab"
            aria-selected={view === k}
            className={cn(
              "shrink-0 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              view === k
                ? "bg-elevated text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </Link>
        ))}
      </div>

      {rows.length > 0 && (
        <section className="panel mb-6 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="border-b text-left text-[11px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-2 font-medium">Instrument</th>
                <th className="px-4 py-2 text-right font-medium">Price</th>
                <th className="px-4 py-2 text-right font-medium">Change</th>
                <th className="hidden px-4 py-2 sm:table-cell">
                  <span className="sr-only">Trend</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((i) => (
                <tr key={i.id} className="border-b last:border-0 hover:bg-elevated/50">
                  <td className="px-4 py-2.5">
                    <Link to="/markets/$id" params={{ id: i.id }} className="block hover:underline">
                      <div className="font-medium">{i.name}</div>
                      <div className="num text-[11px] text-muted-foreground">{i.symbol}</div>
                    </Link>
                  </td>
                  <td className="num px-4 py-2.5 text-right">
                    {fmtInstrument(i)}
                    <span className="text-[11px] text-muted-foreground">{unitSuffix(i.unit)}</span>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <Change pct={i.changePct} />
                  </td>
                  <td className="hidden px-4 py-2.5 sm:table-cell">
                    <Sparkline
                      id={i.id}
                      price={i.price}
                      changePct={i.changePct}
                      data={i.spark}
                      className="ml-auto"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {showCompanies && (
        <section className="panel overflow-hidden">
          <div className="border-b px-4 py-2.5 font-display text-sm font-semibold">Companies</div>
          <table className="w-full text-sm">
            <tbody>
              {quotes.companies.map((c) => (
                <tr key={c.symbol} className="border-b last:border-0 hover:bg-elevated/50">
                  <td className="px-4 py-2.5">
                    <Link
                      to="/stock/$symbol"
                      params={{ symbol: c.symbol }}
                      search={{ tab: undefined }}
                      className="block hover:underline"
                    >
                      <div className="font-medium">{c.name}</div>
                      <div className="num text-[11px] text-muted-foreground">
                        NSE: {c.symbol} · {c.sector}
                      </div>
                    </Link>
                  </td>
                  <td className="num px-4 py-2.5 text-right">₹{fmtPrice(c.price)}</td>
                  <td className="px-4 py-2.5 text-right">
                    <Change pct={c.changePct} />
                  </td>
                  <td className="hidden px-4 py-2.5 sm:table-cell">
                    <Sparkline
                      id={c.symbol}
                      price={c.price}
                      changePct={c.changePct}
                      data={c.spark}
                      className="ml-auto"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </Page>
  );
}
