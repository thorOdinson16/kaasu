import { createServerFn } from "@tanstack/react-start";

import { getProvider } from "@/server/market";
import * as V from "@/server/validate";

import type { Fundamentals } from "./market-types";

/** Company fundamentals from the configured market-data provider, or null if unavailable. */
export const getFundamentals = createServerFn({ method: "GET" })
  .inputValidator(V.parseSymbolParam)
  .handler(async ({ data }): Promise<Fundamentals | null> =>
    getProvider().fundamentals(data.symbol),
  );
