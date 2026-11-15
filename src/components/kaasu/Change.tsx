import { ArrowDownRight, ArrowUpRight } from "lucide-react";

import { fmtPct } from "@/lib/format";
import { cn } from "@/lib/utils";

export function Change({
  pct,
  className,
  icon = false,
}: {
  pct: number;
  className?: string;
  icon?: boolean;
}) {
  const up = pct >= 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "num inline-flex items-center gap-0.5 text-xs font-medium",
        up ? "text-up" : "text-down",
        className,
      )}
    >
      {icon && <Icon className="size-3.5" />}
      {fmtPct(pct)}
    </span>
  );
}
