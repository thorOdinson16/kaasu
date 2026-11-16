import { ActionError } from "./errors";

/*
 * In-memory sliding-window rate limits per user. Good enough for one server process; with
 * several instances move this to Redis or a database table.
 */

const HOUR = 3_600_000;

export const RULES = {
  post: { max: 10, windowMs: HOUR, label: "posting" },
  comment: { max: 60, windowMs: HOUR, label: "commenting" },
  vote: { max: 600, windowMs: HOUR, label: "voting" },
  follow: { max: 200, windowMs: HOUR, label: "following" },
  report: { max: 20, windowMs: HOUR, label: "reporting" },
  edit: { max: 60, windowMs: HOUR, label: "editing" },
  misc: { max: 600, windowMs: HOUR, label: "that action" },
  signin: { max: 20, windowMs: HOUR, label: "signing in" },
  guest: { max: 100, windowMs: HOUR, label: "starting sessions" },
  clienterror: { max: 30, windowMs: HOUR, label: "reporting errors" },
} as const;
export type Rule = keyof typeof RULES;

const hits = new Map<string, number[]>();

export function rateLimit(userId: string, rule: Rule, now = Date.now()) {
  const { max, windowMs, label } = RULES[rule];
  const key = `${rule}:${userId}`;
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    const mins = Math.max(1, Math.ceil((windowMs - (now - recent[0]!)) / 60_000));
    throw new ActionError(`You're ${label} too fast. Try again in about ${mins} min.`, 429);
  }
  recent.push(now);
  hits.set(key, recent);
}

export function resetRateLimits() {
  hits.clear();
}
