// @vitest-environment node
import { describe, expect, it } from "vitest";

import * as A from "./actions.server";
import { extractMentions, extractTickers } from "./mentions";
import { connectTestDatabase, makeUser, uniq } from "./testing";
import * as V from "./validate";

const hasDb = connectTestDatabase();

describe("extractors", () => {
  it("finds distinct @mentions and ignores emails", () => {
    expect(extractMentions("hi @alice_1 and @Alice_1, mail bob@example.com, @x")).toEqual([
      "alice_1",
    ]);
  });
  it("finds only known $TICKERs", () => {
    expect(extractTickers("$TCS and $tcs beat $NOPE, costs $100")).toEqual(["TCS"]);
  });
});

const postInput = (body: string, companies: string[] = []) =>
  V.parseCreatePost({
    id: uniq("p"),
    title: `Mention test ${uniq("t")}`,
    body,
    community: "indian-markets",
    flair: "Discussion",
    tags: [],
    companies,
    instruments: [],
  });

describe.skipIf(!hasDb)("mentions and sentiment", () => {
  it("tags companies from $TICKER and notifies mentioned users", async () => {
    const author = await makeUser();
    const friend = await makeUser();
    const p = postInput(`Thoughts on $TCS, @${friend.username} what do you think?`);
    await A.createPost(author, p);
    const feed = await A.bootstrap(friend);
    expect(feed.notifications.some((n) => n.kind === "mention" && n.to.id === p.id)).toBe(true);
    const meta = await A.bootstrap(author);
    expect(meta.posts.find((x) => x.id === p.id)?.companies).toContain("TCS");
  });

  it("notifies on a mention in a comment", async () => {
    const author = await makeUser();
    const friend = await makeUser();
    const p = postInput("A post body with enough words in it.");
    await A.createPost(author, p);
    await A.createComment(
      author,
      V.parseCreateComment({
        id: uniq("c"),
        postId: p.id,
        parentId: null,
        body: `cc @${friend.username}`,
      }),
    );
    expect((await A.bootstrap(friend)).notifications.some((n) => n.kind === "mention")).toBe(true);
  });

  it("counts, switches and clears a sentiment vote", async () => {
    const a = await makeUser();
    const b = await makeUser();
    await A.setSentiment(a, { symbol: "TCS", side: "bull" });
    let s = await A.setSentiment(b, { symbol: "TCS", side: "bear" });
    expect(s.bear).toBeGreaterThanOrEqual(1);
    expect(s.mine).toBe("bear");
    s = await A.setSentiment(b, { symbol: "TCS", side: "bull" });
    expect(s.mine).toBe("bull");
    const before = s.bull;
    s = await A.setSentiment(b, { symbol: "TCS", side: "bull" });
    expect(s.mine).toBeNull();
    expect(s.bull).toBe(before - 1);
  });
});

describe.skipIf(!hasDb)("price alerts", () => {
  it("fires once when a level is crossed, and limits open alerts", async () => {
    const { setProvider } = await import("./market");
    const { createAlert, checkAlerts, listAlerts } = await import("./alerts.server");
    setProvider({
      name: "test",
      quotes: async () => ({
        "c:TCS": { price: 4000, changePct: 0, spark: [], asOf: 0, currency: "INR" },
      }),
      history: async () => [],
      fundamentals: async () => null,
      news: async () => [],
    });
    try {
      const u = await makeUser();
      await createAlert(u, { symbol: "TCS", direction: "above", level: 3900 });
      await createAlert(u, { symbol: "TCS", direction: "below", level: 3000 });
      await checkAlerts(u);
      await checkAlerts(u);
      const list = await listAlerts(u, "TCS");
      expect(list.filter((a) => a.triggered)).toHaveLength(1);
      const note = (await A.bootstrap(u)).notifications.filter((n) => n.kind === "alert");
      expect(note).toHaveLength(1);
      for (let i = 0; i < 9; i++)
        await createAlert(u, { symbol: "TCS", direction: "above", level: 9000 + i });
      await expect(
        createAlert(u, { symbol: "TCS", direction: "above", level: 9999 }),
      ).rejects.toThrow(/up to 10/);
    } finally {
      setProvider(undefined);
    }
  });
});

describe.skipIf(!hasDb)("pinned comment", () => {
  it("lets the author or a moderator pin, and nobody else", async () => {
    const S = await import("./social.server");
    const author = await makeUser();
    const other = await makeUser();
    const mod = await makeUser({ moderator: true });
    const p = postInput("A post body with enough words in it.");
    await A.createPost(author, p);
    const c = V.parseCreateComment({ id: uniq("c"), postId: p.id, parentId: null, body: "pin me" });
    await A.createComment(other, c);
    await expect(S.pinComment(other, { postId: p.id, commentId: c.id })).rejects.toThrow(
      /author or a moderator/,
    );
    await S.pinComment(author, { postId: p.id, commentId: c.id });
    expect((await A.bootstrap(author)).posts.find((x) => x.id === p.id)?.pinnedCommentId).toBe(
      c.id,
    );
    await S.pinComment(mod, { postId: p.id, commentId: null });
    expect(
      (await A.bootstrap(author)).posts.find((x) => x.id === p.id)?.pinnedCommentId,
    ).toBeUndefined();
  });
});
