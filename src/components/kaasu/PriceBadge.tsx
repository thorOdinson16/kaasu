import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

import { DemoBadge } from "./DemoBadge";

/** Labels a price honestly: delayed Yahoo Finance data when live, demo data otherwise. */
export function PriceBadge({ live, className }: { live: boolean; className?: string | undefined }) {
  if (!live) return <DemoBadge className={className} />;
  return (
    <Badge
      variant="info"
      className={cn(
        "shrink-0 px-1.5 py-0 font-mono text-[10px] uppercase tracking-wider",
        className,
      )}
      title="Delayed quote from Yahoo Finance (unofficial source). Not real-time, not advice."
    >
      Delayed · Yahoo
    </Badge>
  );
}
