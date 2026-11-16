// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";

import * as A from "./actions.server";
import { ActionError } from "./errors";
import { NEW_ACCOUNT_HOURS, RULES, rateLimit } from "./ratelimit.server";
import { connectTestDatabase, makeUser, uniq } from "./testing";
import * as V from "./validate";

const hasDb = connectTestDatabase();

const status = async (p: Promise<unknown>) =>
  p.then(
    () => 0,
    (e: unknown) => (e instanceof ActionError ? e.status : -1),
  );

const newPost = () =>
  V.parseCreatePost({
    id: uniq("p"),
    title: "Is the rally broad enough?",
    body: "Testing a post body with enough words.",
    community: "indian-markets",
    flair: "Discussion",
    tags: ["NIFTY50"],
    companies: [],
    instruments: [],
  });

describe.skipIf(!hasDb)("rate limits (database)", () => {
  it("allows up to the cap, then answers 429 with a wait time", async () => {
    const who = uniq("u");
    for (let i = 0; i < RULES.comment.max; i++) await rateLimit(who, "comment");
    const e = await rateLimit(who, "comment").then(
      () => null,
      (err: unknown) => err,
    );
    expect(e).toBeInstanceOf(ActionError);
    expect((e as ActionError).status).toBe(429);
    expect((e as ActionError).message).toMatch(/commenting too fast.*about \d+ min/);
  });

  it("counts each person and each rule separately", async () => {
    const a = uniq("a");
    const b = uniq("b");
    for (let i = 0; i < RULES.report.max; i++) await rateLimit(a, "report");
    expect(await status(rateLimit(a, "report"))).toBe(429);
    expect(await status(rateLimit(b, "report"))).toBe(0);
    expect(await status(rateLimit(a, "comment"))).toBe(0);
  });

  it("does not count refused attempts and forgets actions outside the window", async () => {
    const { query } = await import("./db.server");
    const who = uniq("w");
    const key = `report:${who}`;
    // fill the cap with actions from just over an hour ago: they no longer count
    await query(
      "insert into rate_events (key, at) select $1, now() - interval '61 minutes' from generate_series(1, $2)",
      [key, RULES.report.max],
    );
    expect(await status(rateLimit(who, "report"))).toBe(0);
    // refused attempts must not extend the lockout
    for (let i = 1; i < RULES.report.max; i++) await rateLimit(who, "report");
    for (let i = 0; i < 5; i++) expect(await status(rateLimit(who, "report"))).toBe(429);
    const n = await query<{ n: number }>(
      "select count(*)::int n from rate_events where key = $1 and at > now() - interval '1 hour'",
      [key],
    );
    expect(n.rows[0]?.n).toBe(RULES.report.max);
  });

  it("holds the cap under a burst of parallel requests", async () => {
    const who = uniq("burst");
    const results = await Promise.all(
      Array.from({ length: RULES.post.max * 3 }, () => status(rateLimit(who, "post"))),
    );
    expect(results.filter((s) => s === 0)).toHaveLength(RULES.post.max);
    expect(results.filter((s) => s === 429)).toHaveLength(RULES.post.max * 2);
  });

  it("applies the stricter cap to accounts under a day old, then relaxes it", async () => {
    const fresh = await makeUser({ fresh: true });
    for (let i = 0; i < RULES.post.newMax; i++) await A.createPost(fresh, newPost());
    expect(await status(A.createPost(fresh, newPost()))).toBe(429);

    // the same account, now past the new-account period, gets the normal cap
    const { query } = await import("./db.server");
    await query("update users set created_at = now() - $2::int * interval '1 hour' where id = $1", [
      fresh.id,
      NEW_ACCOUNT_HOURS + 1,
    ]);
    expect(await status(A.createPost(fresh, newPost()))).toBe(0);
  });

  it("leaves established accounts on the normal cap", async () => {
    const old = await makeUser();
    for (let i = 0; i < RULES.post.newMax + 2; i++) await A.createPost(old, newPost());
  });

  it("applies new-account limits only to the rules that define one", async () => {
    const fresh = await makeUser({ fresh: true });
    // votes have no stricter cap: a brand-new account can still vote freely
    expect(RULES.vote).not.toHaveProperty("newMax");
    await A.createPost(fresh, newPost());
  });
});
