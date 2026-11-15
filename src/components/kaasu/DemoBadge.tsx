import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function DemoBadge({
  label = "Demo data",
  className,
}: {
  label?: string;
  className?: string | undefined;
}) {
  return (
    <Badge
      variant="demo"
      className={cn("shrink-0", className)}
      title="Illustrative sample content — not live, not advice"
    >
      {label}
    </Badge>
  );
}
