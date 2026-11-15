import { Line, LineChart, ResponsiveContainer, YAxis } from "recharts";

import { sparkline } from "@/lib/series";
import { cn } from "@/lib/utils";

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
  const data =
    real && real.length >= 2 ? real.map((v) => ({ v })) : sparkline(id, price, changePct);
  return (
    <div className={cn("h-8 w-20", className)} aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 2, bottom: 2, left: 0, right: 0 }}>
          <YAxis hide domain={["dataMin", "dataMax"]} />
          <Line
            type="monotone"
            dataKey="v"
            dot={false}
            strokeWidth={1.6}
            isAnimationActive={false}
            stroke={changePct >= 0 ? "var(--up)" : "var(--down)"}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
