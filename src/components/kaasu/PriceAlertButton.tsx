import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing, X } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { addAlert, getAlerts, removeAlert } from "@/lib/api.functions";
import { fmtPrice } from "@/lib/format";
import { useHydrated } from "@/lib/use-hydrated";

/** Set a price level on a company and get a notification when it is crossed. */
export function PriceAlertButton({ symbol, price }: { symbol: string; price: number }) {
  const hydrated = useHydrated();
  const qc = useQueryClient();
  const key = ["alerts", symbol];
  const [level, setLevel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { data } = useQuery({
    queryKey: key,
    queryFn: () => getAlerts({ data: { symbol } }),
    enabled: hydrated,
    refetchOnWindowFocus: false,
  });
  const add = useMutation({
    mutationFn: (v: { direction: "above" | "below"; level: number }) =>
      addAlert({ data: { symbol, ...v } }),
    onSuccess: () => {
      setLevel("");
      setError(null);
      void qc.invalidateQueries({ queryKey: key });
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Could not save the alert."),
  });
  const remove = useMutation({
    mutationFn: (id: number) => removeAlert({ data: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
  });
  const active = data?.filter((a) => !a.triggered) ?? [];
  const n = Number(level);
  const valid = Number.isFinite(n) && n > 0;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="soft" aria-label={`Price alerts for ${symbol}`}>
          <BellRing /> Alert{active.length > 0 ? ` (${active.length})` : ""}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80">
        <h3 className="font-display text-sm font-semibold">Price alerts</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Now ₹{fmtPrice(price)}. You'll be notified the next time you open Kaasu after the price
          crosses your level.
        </p>
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => e.preventDefault()}
          aria-label="New price alert"
        >
          <Input
            inputMode="decimal"
            placeholder="Price level (₹)"
            aria-label="Price level in rupees"
            value={level}
            onChange={(e) => setLevel(e.target.value)}
          />
        </form>
        <div className="mt-2 flex gap-2">
          <Button
            variant="soft"
            className="flex-1"
            disabled={!valid || add.isPending}
            onClick={() => add.mutate({ direction: "above", level: n })}
          >
            Goes above
          </Button>
          <Button
            variant="soft"
            className="flex-1"
            disabled={!valid || add.isPending}
            onClick={() => add.mutate({ direction: "below", level: n })}
          >
            Falls below
          </Button>
        </div>
        {error && (
          <p role="alert" className="mt-2 text-xs text-down">
            {error}
          </p>
        )}
        {data && data.length > 0 && (
          <ul className="mt-3 space-y-1.5 text-sm">
            {data.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-2">
                <span className={a.triggered ? "text-muted-foreground line-through" : ""}>
                  {a.direction === "above" ? "Above" : "Below"}{" "}
                  <span className="num">₹{fmtPrice(a.level)}</span>
                  {a.triggered && " · triggered"}
                </span>
                <button
                  type="button"
                  aria-label="Remove alert"
                  className="rounded p-1 text-muted-foreground hover:text-foreground"
                  onClick={() => remove.mutate(a.id)}
                >
                  <X className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
