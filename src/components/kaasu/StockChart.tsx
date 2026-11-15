import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipProps,
} from "recharts";

import { Button } from "@/components/ui/button";
import { fmtCompact, fmtPct, fmtPrice } from "@/lib/format";
import { getHistory } from "@/lib/quotes.functions";
import { generateSeries, TIMEFRAMES, type Candle, type Timeframe } from "@/lib/series";
import { cn } from "@/lib/utils";

import { DemoBadge } from "./DemoBadge";
import { PriceBadge } from "./PriceBadge";

type ChartType = "Line" | "Area" | "Candles";

interface CandleShapeProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  payload?: Candle;
}

/** Draws wick + body inside the bar's [low, high] pixel box. */
function CandleShape({ x = 0, y = 0, width = 0, height = 0, payload }: CandleShapeProps) {
  if (!payload) return null;
  const { open, close, high, low } = payload;
  const range = high - low || 1;
  const px = (v: number) => y + ((high - v) / range) * height;
  const up = close >= open;
  const color = up ? "var(--up)" : "var(--down)";
  const bodyTop = px(Math.max(open, close));
  const bodyH = Math.max(1, Math.abs(px(open) - px(close)));
  const cx = x + width / 2;
  const bw = Math.max(1.5, width * 0.7);
  return (
    <g>
      <line x1={cx} x2={cx} y1={y} y2={y + height} stroke={color} strokeWidth={1} />
      <rect x={cx - bw / 2} y={bodyTop} width={bw} height={bodyH} fill={color} />
    </g>
  );
}

function ChartTooltip({ active, payload }: TooltipProps<number, string>) {
  const d = payload?.[0]?.payload as Candle | undefined;
  if (!active || !d) return null;
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs shadow-pop">
      <div className="mb-1 font-medium">{d.label}</div>
      <div className="num grid grid-cols-2 gap-x-3 gap-y-0.5 text-muted-foreground">
        <span>Open</span>
        <span className="text-right text-foreground">{fmtPrice(d.open)}</span>
        <span>High</span>
        <span className="text-right text-foreground">{fmtPrice(d.high)}</span>
        <span>Low</span>
        <span className="text-right text-foreground">{fmtPrice(d.low)}</span>
        <span>Close</span>
        <span className="text-right text-foreground">{fmtPrice(d.close)}</span>
        <span>Volume</span>
        <span className="text-right text-foreground">{fmtCompact(d.volume)}</span>
      </div>
    </div>
  );
}

export function StockChart({
  id,
  price,
  currency = "₹",
  height = 320,
  quoteKey,
}: {
  id: string;
  price: number;
  /** when set, real delayed candles are fetched for this Yahoo-mapped key */
  quoteKey?: string | undefined;
  currency?: string;
  height?: number;
}) {
  const [tf, setTf] = useState<Timeframe>("6M");
  const [type, setType] = useState<ChartType>("Area");
  const history = useQuery({
    queryKey: ["history", quoteKey, tf],
    queryFn: () => getHistory({ data: { key: quoteKey ?? "", tf } }),
    enabled: !!quoteKey,
    staleTime: 5 * 60_000,
    retry: 1,
  });
  const real = !!quoteKey && (history.data?.length ?? 0) > 1;
  const generated = useMemo(() => generateSeries(id, price, tf), [id, price, tf]);
  const data = real && history.data ? history.data : generated;
  const first = data[0]?.open ?? price;
  const last = data.at(-1)?.close ?? price;
  const pct = ((last - first) / first) * 100;
  const color = pct >= 0 ? "var(--up)" : "var(--down)";
  const gid = `grad-${id}`;

  return (
    <div className="panel p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="num text-xl font-semibold">
              {currency}
              {fmtPrice(last)}
            </span>
            <span className={cn("num text-sm", pct >= 0 ? "text-up" : "text-down")}>
              {fmtPct(pct)} · {tf}
            </span>
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">
            {real
              ? "Delayed historical prices from Yahoo Finance (unofficial source)"
              : quoteKey && history.isLoading
                ? "Loading delayed prices…"
                : "Illustrative historical prices generated for the prototype"}
          </div>
        </div>
        {real ? <PriceBadge live /> : <DemoBadge />}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-0.5" role="group" aria-label="Timeframe">
          {TIMEFRAMES.map((t) => (
            <Button
              key={t}
              size="xs"
              variant={tf === t ? "selected" : "subtle"}
              onClick={() => setTf(t)}
              aria-pressed={tf === t}
              className="num"
            >
              {t}
            </Button>
          ))}
        </div>
        <div
          className="flex gap-0.5 rounded-md bg-surface p-0.5"
          role="group"
          aria-label="Chart type"
        >
          {(["Line", "Area", "Candles"] as const).map((t) => (
            <Button
              key={t}
              size="xs"
              variant={type === t ? "soft" : "subtle"}
              onClick={() => setType(t)}
              aria-pressed={type === t}
            >
              {t}
            </Button>
          ))}
        </div>
      </div>

      <div className="mt-3" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={data}
            syncId={`sync-${id}`}
            margin={{ top: 8, right: 4, left: 0, bottom: 0 }}
          >
            <defs>
              <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.28} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              minTickGap={40}
            />
            <YAxis
              orientation="right"
              domain={["auto", "auto"]}
              tick={{
                fill: "var(--muted-foreground)",
                fontSize: 11,
                fontFamily: "var(--font-mono)",
              }}
              tickLine={false}
              axisLine={false}
              width={64}
              tickFormatter={(v: number) => fmtPrice(v, v > 1000 ? 0 : 2)}
            />
            <Tooltip
              content={<ChartTooltip />}
              cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 3" }}
            />
            {type === "Area" && (
              <Area
                type="monotone"
                dataKey="close"
                stroke={color}
                strokeWidth={2}
                fill={`url(#${gid})`}
                isAnimationActive={false}
              />
            )}
            {type === "Line" && (
              <Line
                type="monotone"
                dataKey="close"
                stroke={color}
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            )}
            {type === "Candles" && (
              <Bar
                dataKey={(d: Candle) => [d.low, d.high]}
                shape={<CandleShape />}
                isAnimationActive={false}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-1 h-16">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={data}
            syncId={`sync-${id}`}
            margin={{ top: 0, right: 68, left: 0, bottom: 0 }}
          >
            <XAxis dataKey="label" hide />
            <YAxis hide />
            <Tooltip content={() => null} cursor={{ fill: "var(--elevated)" }} />
            <Bar dataKey="volume" fill="var(--info)" fillOpacity={0.35} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-1 text-[11px] text-muted-foreground">Volume (illustrative)</div>
    </div>
  );
}
