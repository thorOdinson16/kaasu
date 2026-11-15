import { Link } from "@tanstack/react-router";

import { tagTarget } from "@/lib/links";
import { cn } from "@/lib/utils";

export function TagLink({ tag, className }: { tag: string; className?: string }) {
  const t = tagTarget(tag);
  const cls = cn(
    "num inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors",
    t.kind === "search"
      ? "bg-elevated/70 text-muted-foreground hover:text-foreground"
      : "bg-primary/10 text-primary hover:bg-primary/20",
    className,
  );
  if (t.kind === "stock")
    return (
      <Link
        to="/stock/$symbol"
        params={{ symbol: t.symbol }}
        search={{ tab: undefined }}
        className={cls}
      >
        #{tag}
      </Link>
    );
  if (t.kind === "instrument")
    return (
      <Link to="/markets/$id" params={{ id: t.id }} className={cls}>
        #{tag}
      </Link>
    );
  return (
    <Link to="/search" search={{ q: t.q, type: undefined }} className={cls}>
      #{tag}
    </Link>
  );
}
