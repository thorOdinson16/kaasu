import { useQuery } from "@tanstack/react-query";

import { getFundamentals } from "./fundamentals.functions";
import { useHydrated } from "./use-hydrated";

/** Live fundamentals for one company; undefined while loading or when the feed is unavailable. */
export function useFundamentals(symbol: string) {
  const hydrated = useHydrated();
  const { data } = useQuery({
    queryKey: ["fundamentals", symbol],
    queryFn: () => getFundamentals({ data: { symbol } }),
    staleTime: 6 * 3_600_000,
    enabled: !!symbol,
    retry: 1,
    refetchOnWindowFocus: false,
  });
  return hydrated ? (data ?? undefined) : undefined;
}
