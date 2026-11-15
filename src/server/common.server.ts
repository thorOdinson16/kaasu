import type { Me } from "@/lib/api-types";

import { ActionError } from "./errors";
import { rateLimit, type Rule } from "./ratelimit.server";

export type Input<F extends (d: unknown) => unknown> = ReturnType<F>;

/** Every write goes through here: suspended accounts are refused and abuse is rate-limited. */
export function gate(me: Me, rule: Rule) {
  if (me.banned) throw new ActionError("This account is suspended.", 403);
  rateLimit(me.id, rule);
}
