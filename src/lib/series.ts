// Deterministic illustrative price series. Seeded per symbol so server and client render the same.

export const TIMEFRAMES = ["1D", "1W", "1M", "3M", "6M", "1Y", "5Y", "MAX"] as const;
export type Timeframe = (typeof TIMEFRAMES)[number];

export interface Candle {
  t: number;
  label: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

function seeded(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CONFIG: Record<Timeframe, { points: number; stepMs: number; vol: number; drift: number }> = {
  "1D": { points: 75, stepMs: 5 * 60_000, vol: 0.0016, drift: 0 },
  "1W": { points: 35, stepMs: 4 * 3_600_000, vol: 0.004, drift: 0.0002 },
  "1M": { points: 22, stepMs: 86_400_000, vol: 0.011, drift: 0.0006 },
  "3M": { points: 64, stepMs: 86_400_000, vol: 0.011, drift: 0.0005 },
  "6M": { points: 126, stepMs: 86_400_000, vol: 0.011, drift: 0.0005 },
  "1Y": { points: 52, stepMs: 7 * 86_400_000, vol: 0.022, drift: 0.002 },
  "5Y": { points: 60, stepMs: 30 * 86_400_000, vol: 0.05, drift: 0.008 },
  MAX: { points: 80, stepMs: 60 * 86_400_000, vol: 0.07, drift: 0.014 },
};

const END = Date.UTC(2026, 10, 13, 10, 0, 0);

export function generateSeries(key: string, lastPrice: number, tf: Timeframe): Candle[] {
  const rnd = seeded(`${key}:${tf}`);
  const { points, stepMs, vol, drift } = CONFIG[tf];
  // Walk backwards from the current price so the series ends on the demo quote.
  const closes: number[] = [lastPrice];
  for (let i = 1; i < points; i++) {
    const shock = (rnd() - 0.5) * 2 * vol + drift;
    closes.unshift(Math.max((closes[0] ?? lastPrice) / (1 + shock), lastPrice * 0.05));
  }
  return closes.map((close, i) => {
    const open = i === 0 ? close * (1 - (rnd() - 0.5) * vol) : (closes[i - 1] ?? close);
    const wiggle = Math.abs(close - open) + close * vol * 0.6 * rnd();
    const high = Math.max(open, close) + wiggle * rnd();
    const low = Math.min(open, close) - wiggle * rnd();
    const t = END - (points - 1 - i) * stepMs;
    return {
      t,
      label: labelFor(t, tf),
      open: round(open),
      high: round(high),
      low: round(low),
      close: round(close),
      volume: Math.round((0.6 + rnd()) * 1_000_000),
    };
  });
}

function round(n: number) {
  return n >= 100 ? Math.round(n * 100) / 100 : Math.round(n * 10000) / 10000;
}

export function labelFor(t: number, tf: Timeframe) {
  const d = new Date(t);
  const opts: Intl.DateTimeFormatOptions =
    tf === "1D"
      ? { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" }
      : tf === "1W"
        ? { weekday: "short", hour: "2-digit", timeZone: "Asia/Kolkata" }
        : tf === "5Y" || tf === "MAX"
          ? { month: "short", year: "2-digit", timeZone: "UTC" }
          : { day: "numeric", month: "short", timeZone: "UTC" };
  return d.toLocaleString("en-IN", opts);
}

export function sparkline(key: string, lastPrice: number, changePct: number) {
  // Intraday-shaped sparkline that ends near the stated daily move.
  const rnd = seeded(`spark:${key}`);
  const n = 28;
  const start = lastPrice / (1 + changePct / 100);
  const pts: { v: number }[] = [];
  for (let i = 0; i < n; i++) {
    const base = start + ((lastPrice - start) * i) / (n - 1);
    const noise = (rnd() - 0.5) * lastPrice * 0.004;
    pts.push({ v: i === n - 1 ? lastPrice : base + noise });
  }
  return pts;
}
