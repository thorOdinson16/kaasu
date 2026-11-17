// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";

import * as A from "./actions.server";
import { setProvider } from "./market";
import { connectTestDatabase, makeUser, uniq } from "./testing";
import { levelFor } from "./reputation";
import * as V from "./validate";

const hasDb = connectTestDatabase();

const withPrice = (price: number) =>
  setProvider({
    name: "test",
    quotes: async () => ({
      "c:TCS": { price, changePct: 0, spark: [], asOf: 0, currency: "INR" },
    }),
    history: async () => [],
    fundamentals: async () => null,
    news: async () => [],
  });

const day = (offset: number) =>
  new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

const postWith = (prediction: unknown) =>
  V.parseCreatePost({
    id: uniq("p"),
    title: `Prediction ${uniq("t")}`,
    body: "A body with enough words to be valid.",
    community: "indian-markets",
    flair: "Discussion",
    tags: [],
    companies: ["TCS"],
    instruments: [],
    prediction,
  });

afterEach(() => setProvider(undefined));

describe("levels and validation", () => {
  it("maps reputation to levels", () => {
    expect([0, 24, 25, 99, 100, 499, 500].map(levelFor)).toEqual([
      "Newcomer",
      "Newcomer",
      "Contributor",
      "Contributor",
      "Trusted",
      "Trusted",
      "Expert",
    ]);
  });
  it("rejects past dates, far dates and bad targets", () => {
    const base = { symbol: "TCS", direction: "above", target: 4000 };
    expect(() => postWith({ ...base, dueDate: day(-2) })).toThrow();
    expect(() => postWith({ ...base, dueDate: day(900) })).toThrow();
    expect(() => postWith({ ...base, dueDate: day(10), target: -1 })).toThrow();
    expect(() => postWith({ ...base, symbol: "NOPE", dueDate: day(10) })).toThrow();
    expect(postWith({ ...base, dueDate: day(10) }).prediction?.symbol).toBe("TCS");
  });
});

describe.skipIf(!hasDb)("predictions", () => {
  it("records the price at call time and judges a due call once", async () => {
    withPrice(3500);
    const u = await makeUser();
    const p = postWith({ symbol: "TCS", direction: "above", target: 3600, dueDate: day(5) });
    await A.createPost(u, p);
    const stored = (await A.bootstrap(u)).posts.find((x) => x.id === p.id)?.prediction;
    expect(stored).toMatchObject({ outcome: "pending", priceAtCall: 3500, target: 3600 });

    const { query } = await import("./db.server");
    const { resolveDuePredictions } = await import("./predictions.server");
    await query("update predictions set due_date = current_date - 1 where post_id = $1", [p.id]);
    withPrice(3700);
    await resolveDuePredictions();
    const done = (await A.bootstrap(u)).posts.find((x) => x.id === p.id)?.prediction;
    expect(done).toMatchObject({ outcome: "hit", resolvedPrice: 3700 });
    withPrice(1);
    await resolveDuePredictions();
    expect((await A.bootstrap(u)).posts.find((x) => x.id === p.id)?.prediction?.outcome).toBe(
      "hit",
    );
  });

  it("shows verification, reputation and the track record on the profile", async () => {
    const S = await import("./social.server");
    const { query } = await import("./db.server");
    const author = await makeUser();
    const fan = await makeUser();
    const p = postWith(null);
    await A.createPost(author, p);
    await A.castVote(fan, V.parseVote({ kind: "post", id: p.id, dir: 1 }));
    await query("update users set verified_note = 'SEBI RIA test' where id = $1", [author.id]);
    const prof = await S.getProfile(fan, { username: author.username });
    expect(prof).toMatchObject({ verifiedNote: "SEBI RIA test", reputation: 1, level: "Newcomer" });
    expect(prof?.predictions).toEqual({ hit: 0, miss: 0, pending: 0 });
    expect((await A.bootstrap(fan)).posts.find((x) => x.id === p.id)?.verified).toBe(
      "SEBI RIA test",
    );
  });
});
