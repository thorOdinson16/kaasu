import { createServerFn } from "@tanstack/react-start";

import { getProvider } from "@/server/market";
import * as V from "@/server/validate";

import type { Candle, Quote } from "./market-types";

/*
 * Market data for the client, through whichever provider is configured (see src/server/market).
 * The browser never talks to a data vendor directly, and can only ask for known keys.
 */

export const getQuotes = createServerFn({ method: "GET" }).handler(
  async (): Promise<Record<string, Quote>> => {
    try {
      return await getProvider().quotes();
    } catch {
      return {};
    }
  },
);

export const getHistory = createServerFn({ method: "GET" })
  .inputValidator(V.parseHistory)
  .handler(async ({ data }): Promise<Candle[]> => getProvider().history(data.key, data.tf));
