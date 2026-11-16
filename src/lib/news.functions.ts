import { createServerFn } from "@tanstack/react-start";

import { getProvider } from "@/server/market";
import * as V from "@/server/validate";

import type { Headline } from "./market-types";

/** Real headlines (attributed, linked out) from the configured market-data provider. */
export const getNews = createServerFn({ method: "GET" })
  .inputValidator(V.parseNewsKey)
  .handler(async ({ data }): Promise<Headline[]> => getProvider().news(data.key));
