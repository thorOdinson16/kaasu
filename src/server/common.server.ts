import type { Me } from "@/lib/api-types";

import { query } from "./db.server";
import { ActionError } from "./errors";
import { NEW_ACCOUNT_HOURS, rateLimit, RULES, type Rule } from "./ratelimit.server";

export type Input<F extends (d: unknown) => unknown> = ReturnType<F>;

/**
 * Every write goes through here: suspended accounts are refused and abuse is rate-limited.
 * Accounts under a day old get the stricter cap on rules that define one (spam arrives as new
 * accounts); the account's age is only looked up for those rules.
 */
export async function gate(me: Me, rule: Rule) {
  if (me.banned) throw new ActionError("This account is suspended.", 403);
  let fresh = false;
  if ("newMax" in RULES[rule]) {
    const { rows } = await query<{ fresh: boolean }>(
      `select created_at > now() - $2::int * interval '1 hour' as fresh from users where id = $1`,
      [me.id, NEW_ACCOUNT_HOURS],
    );
    fresh = rows[0]?.fresh ?? false;
  }
  await rateLimit(me.id, rule, { fresh });
}
