import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { instruments } from "@/data/instruments";
import { companies } from "@/data/companies";
import type { Company, Instrument } from "@/lib/types";

import { companyKey, instrumentKey } from "./quote-map";
import { getQuotes } from "./quotes.functions";
import { useHydrated } from "./use-hydrated";

export type LiveCompany = Company & { live: boolean; spark?: number[] | undefined };
export type LiveInstrument = Instrument & { live: boolean; spark?: number[] | undefined };

/**
 * Overlays delayed Yahoo Finance quotes on the illustrative demo data. Anything without a live
 * quote (not mapped, or the feed is down) falls back to its demo price and reports `live: false`
 * so the UI can label it honestly.
 */
export function useQuotes() {
  const hydrated = useHydrated();
  const query = useQuery({
    queryKey: ["quotes"],
    queryFn: () => getQuotes(),
    refetchInterval: 60_000,
    staleTime: 30_000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
  // Until this component has mounted, render exactly what the server rendered (no data yet).
  const data = hydrated ? query.data : undefined;
  const isLoading = hydrated ? query.isLoading : true;

  return useMemo(() => {
    const company = (c: Company): LiveCompany => {
      const q = data?.[companyKey(c.symbol)];
      if (!q) return { ...c, live: false };
      return {
        ...c,
        price: q.price,
        changePct: q.changePct,
        high52: q.high52 ?? c.high52,
        low52: q.low52 ?? c.low52,
        live: true,
        spark: q.spark,
      };
    };
    const instrument = (i: Instrument): LiveInstrument => {
      const q = data?.[instrumentKey(i.id)];
      if (!q) return { ...i, live: false };
      return { ...i, price: q.price, changePct: q.changePct, live: true, spark: q.spark };
    };
    const asOf = Math.max(0, ...Object.values(data ?? {}).map((q) => q.asOf));
    return {
      company,
      instrument,
      companies: companies.map(company),
      instruments: instruments.map(instrument),
      anyLive: !!data && Object.keys(data).length > 0,
      /** loading: first fetch in flight · live: quotes received · offline: feed unavailable */
      status: (isLoading
        ? "loading"
        : data && Object.keys(data).length > 0
          ? "live"
          : "offline") as "loading" | "live" | "offline",
      asOf,
    };
  }, [data, isLoading]);
}
