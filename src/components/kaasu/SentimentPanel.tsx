import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { TrendingDown, TrendingUp } from "lucide-react";

import { Button } from "@/components/ui/button";
import { getSentiment, voteSentiment } from "@/lib/api.functions";
import { useHydrated } from "@/lib/use-hydrated";

/** One-tap bull or bear vote on a company, with the community split. Never declares a winner. */
export function SentimentPanel({ symbol }: { symbol: string }) {
  const hydrated = useHydrated();
  const qc = useQueryClient();
  const key = ["sentiment", symbol];
  const { data } = useQuery({
    queryKey: key,
    queryFn: () => getSentiment({ data: { symbol } }),
    enabled: hydrated,
    refetchOnWindowFocus: false,
  });
  const vote = useMutation({
    mutationFn: (side: "bull" | "bear") => voteSentiment({ data: { symbol, side } }),
    onSuccess: (next) => qc.setQueryData(key, next),
  });
  const total = (data?.bull ?? 0) + (data?.bear ?? 0);
  const bullPct = total ? Math.round(((data?.bull ?? 0) / total) * 100) : 50;

  return (
    <section className="panel p-4" aria-labelledby={`sent-${symbol}`}>
      <h2 id={`sent-${symbol}`} className="font-display text-sm font-semibold">
        How do you see {symbol}?
      </h2>
      <div className="mt-3 flex gap-2">
        <Button
          variant={data?.mine === "bull" ? "selected" : "soft"}
          className="flex-1"
          aria-pressed={data?.mine === "bull"}
          disabled={vote.isPending}
          onClick={() => vote.mutate("bull")}
        >
          <TrendingUp /> Bullish
        </Button>
        <Button
          variant={data?.mine === "bear" ? "selected" : "soft"}
          className="flex-1"
          aria-pressed={data?.mine === "bear"}
          disabled={vote.isPending}
          onClick={() => vote.mutate("bear")}
        >
          <TrendingDown /> Bearish
        </Button>
      </div>
      {total > 0 ? (
        <>
          <div
            className="mt-3 flex h-2 overflow-hidden rounded-full bg-elevated"
            role="img"
            aria-label={`${bullPct}% bullish, ${100 - bullPct}% bearish`}
          >
            <div className="bg-up" style={{ width: `${bullPct}%` }} />
            <div className="bg-down" style={{ width: `${100 - bullPct}%` }} />
          </div>
          <p className="num mt-1.5 text-xs text-muted-foreground">
            {data?.bull} bullish · {data?.bear} bearish · opinions, not advice
          </p>
        </>
      ) : (
        <p className="mt-3 text-xs text-muted-foreground">No votes yet. Be the first.</p>
      )}
    </section>
  );
}
