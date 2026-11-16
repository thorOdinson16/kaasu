import { pool, query } from "./db.server";
import { ActionError } from "./errors";

/*
 * Sliding-window rate limits kept in Postgres (table rate_events), so they are shared by every
 * server instance and survive restarts. Each allowed action is one row; a check counts the rows
 * inside the window. Checks for the same key are serialised with an advisory lock, so a burst of
 * parallel requests cannot all slip under the cap.
 */

const HOUR = 3_600_000;

type RuleDef = {
  max: number;
  windowMs: number;
  label: string;
  /** stricter cap while an account is under a day old (spam arrives as new accounts) */
  newMax?: number;
};

export const RULES = {
  post: { max: 10, newMax: 3, windowMs: HOUR, label: "posting" },
  comment: { max: 60, newMax: 20, windowMs: HOUR, label: "commenting" },
  vote: { max: 600, windowMs: HOUR, label: "voting" },
  follow: { max: 200, newMax: 50, windowMs: HOUR, label: "following" },
  report: { max: 20, newMax: 5, windowMs: HOUR, label: "reporting" },
  edit: { max: 60, windowMs: HOUR, label: "editing" },
  misc: { max: 600, windowMs: HOUR, label: "that action" },
  signin: { max: 20, windowMs: HOUR, label: "signing in" },
  guest: { max: 100, windowMs: HOUR, label: "starting sessions" },
  clienterror: { max: 30, windowMs: HOUR, label: "reporting errors" },
} as const satisfies Record<string, RuleDef>;
export type Rule = keyof typeof RULES;

/** An account counts as new for this long after it is created. */
export const NEW_ACCOUNT_HOURS = 24;

/**
 * Counts one action for `subject` (a user id, or `ip:<address>`), or throws a 429 ActionError
 * when the cap for the window is already used up. Denied attempts are not counted.
 */
export async function rateLimit(subject: string, rule: Rule, opts: { fresh?: boolean } = {}) {
  const def: RuleDef = RULES[rule];
  const max = opts.fresh && def.newMax !== undefined ? def.newMax : def.max;
  const key = `${rule}:${subject}`;

  const client = await pool().connect();
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(hashtext($1))", [key]);
    const { rows } = await client.query<{ n: number; retry_ms: number | null }>(
      `select count(*)::int as n,
              (extract(epoch from (min(at) + $2::int * interval '1 millisecond' - now())) * 1000)::float8 as retry_ms
         from rate_events
        where key = $1 and at > now() - $2::int * interval '1 millisecond'`,
      [key, def.windowMs],
    );
    const { n, retry_ms } = rows[0] ?? { n: 0, retry_ms: null };
    if (n >= max) {
      await client.query("rollback");
      const mins = Math.max(1, Math.ceil((retry_ms ?? def.windowMs) / 60_000));
      throw new ActionError(`You're ${def.label} too fast. Try again in about ${mins} min.`, 429);
    }
    await client.query("insert into rate_events (key) values ($1)", [key]);
    await client.query("commit");
  } catch (e) {
    // an ActionError above already rolled back; roll back anything else (harmless if already done)
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }

  // Tidy old rows now and then; every window is at most an hour, so a day is plenty.
  if (Math.random() < 0.01) {
    void query("delete from rate_events where at < now() - interval '1 day'").catch(() => {});
  }
}
