import { sparkline } from "@/lib/series";
import { cn } from "@/lib/utils";

/**
 * A tiny trend line drawn as plain SVG (no charting library, so it doesn't weigh down every page
 * that shows a price). Uses real intraday closes when given, else an illustrative shape.
 */
export function Sparkline({
  id,
  price,
  changePct,
  data: real,
  className,
}: {
  id: string;
  price: number;
  changePct: number;
  data?: number[] | undefined;
  className?: string;
}) {
  const values = real && real.length >= 2 ? real : sparkline(id, price, changePct).map((p) => p.v);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const W = 100;
  const H = 30;
  const pad = 2;
  const points = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * W;
      const y = pad + (1 - (v - min) / span) * (H - pad * 2);
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      className={cn("h-8 w-20", className)}
      aria-hidden="true"
    >
      <polyline
        points={points}
        fill="none"
        stroke={changePct >= 0 ? "var(--up)" : "var(--down)"}
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
