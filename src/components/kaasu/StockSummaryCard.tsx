import { Link } from "@tanstack/react-router";
import { Check, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { companyBySymbol } from "@/data/companies";
import { instrumentById } from "@/data/instruments";
import { fmtInstrument, fmtPrice } from "@/lib/format";
import { useQuotes } from "@/lib/quotes";
import { useKaasu } from "@/lib/store";
import { cn } from "@/lib/utils";

import { Change } from "./Change";
import { CompanyLogo } from "./Identity";
import { PriceBadge } from "./PriceBadge";
import { Sparkline } from "./Sparkline";

/** Inline company preview inside a feed card — small enough not to compete with the post. */
export function CompanyChip({ symbol }: { symbol: string }) {
  const { company } = useQuotes();
  const base = companyBySymbol(symbol);
  if (!base) return null;
  const c = company(base);
  return (
    <Link
      to="/stock/$symbol"
      params={{ symbol: c.symbol }}
      search={{ tab: undefined }}
      className="flex max-w-sm items-center gap-3 rounded-md border bg-surface/60 px-3 py-2 transition-colors hover:border-primary/40"
    >
      <CompanyLogo symbol={c.symbol} className="size-7 text-[10px]" />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">{c.name}</div>
        <div className="num text-[11px] text-muted-foreground">NSE: {c.symbol}</div>
      </div>
      <Sparkline
        id={c.symbol}
        price={c.price}
        changePct={c.changePct}
        data={c.spark}
        className="h-7 w-16"
      />
      <div className="text-right">
        <div className="num text-sm">₹{fmtPrice(c.price)}</div>
        <Change pct={c.changePct} />
      </div>
    </Link>
  );
}

/** Contextual card on a discussion page: company identity, demo quote, follow + page link. */
export function StockSummaryCard({ symbol, className }: { symbol: string; className?: string }) {
  const { state, toggleFollowCompany } = useKaasu();
  const { company } = useQuotes();
  const base = companyBySymbol(symbol);
  if (!base) return null;
  const c = company(base);
  const following = state.followedCompanies.includes(c.symbol);
  return (
    <div className={cn("panel p-4", className)}>
      <div className="flex items-start gap-3">
        <CompanyLogo symbol={c.symbol} />
        <div className="min-w-0 flex-1">
          <Link
            to="/stock/$symbol"
            params={{ symbol: c.symbol }}
            search={{ tab: undefined }}
            className="block truncate font-display font-semibold hover:underline"
          >
            {c.name}
          </Link>
          <div className="num text-xs text-muted-foreground">NSE: {c.symbol}</div>
        </div>
        <PriceBadge live={c.live} />
      </div>
      <div className="mt-3 flex items-end justify-between gap-2">
        <div>
          <div className="num text-xl font-semibold">₹{fmtPrice(c.price)}</div>
          <Change pct={c.changePct} icon />
        </div>
        <Sparkline
          id={c.symbol}
          price={c.price}
          changePct={c.changePct}
          data={c.spark}
          className="h-10 w-28"
        />
      </div>
      <div className="mt-3 flex gap-2">
        <Button
          size="sm"
          variant={following ? "selected" : "default"}
          className="flex-1"
          onClick={() => toggleFollowCompany(c.symbol)}
        >
          {following ? <Check /> : <Plus />}
          {following ? "Following" : "Follow"}
        </Button>
        <Button size="sm" variant="soft" className="flex-1" asChild>
          <Link to="/stock/$symbol" params={{ symbol: c.symbol }} search={{ tab: undefined }}>
            Company page
          </Link>
        </Button>
      </div>
    </div>
  );
}

export function InstrumentSummaryCard({ id, className }: { id: string; className?: string }) {
  const { instrument } = useQuotes();
  const base = instrumentById(id);
  if (!base) return null;
  const i = instrument(base);
  return (
    <Link
      to="/markets/$id"
      params={{ id: i.id }}
      className={cn(
        "panel flex items-center gap-3 p-3 transition-colors hover:border-primary/40",
        className,
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">{i.name}</div>
        <div className="num text-[11px] text-muted-foreground">{i.symbol}</div>
      </div>
      <Sparkline
        id={i.id}
        price={i.price}
        changePct={i.changePct}
        data={i.spark}
        className="h-7 w-16"
      />
      <div className="text-right">
        <div className="num text-sm">{fmtInstrument(i)}</div>
        <Change pct={i.changePct} />
      </div>
    </Link>
  );
}
