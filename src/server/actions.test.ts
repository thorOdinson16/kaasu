// @vitest-environment node
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

import * as A from "./actions.server";
import { ActionError } from "./errors";
import { makeUser, uniq, connectTestDatabase } from "./testing";
import * as V from "./validate";

const hasDb = connectTestDatabase();

const newPost = (over: Partial<ReturnType<typeof V.parseCreatePost>> = {}) =>
  V.parseCreatePost({
    id: uniq("p"),
    title: "Is the rally broad enough?",
    body: "Testing a post body with enough words.",
    community: "indian-markets",
    flair: "Discussion",
    tags: ["NIFTY50"],
    companies: [],
    instruments: [],
    ...over,
  });

const asRejects = async (p: Promise<unknown>, status?: number) => {
  const e = await p.then(
    () => null,
    (err: unknown) => err,
  );
  expect(e).toBeInstanceOf(ActionError);
  if (status) expect((e as ActionError).status).toBe(status);
};

describe("validators", () => {
  it("accepts a well-formed post", () => {
    expect(newPost().community).toBe("indian-markets");
  });
  it.each([
    ["short title", { title: "ab" }],
    ["unknown community", { community: "nope" }],
    ["unknown flair", { flair: "Rant" }],
    ["bad link", { link: "javascript:alert(1)" }],
    ["non-image data url", { image: "data:text/html;base64,AAAA" }],
    ["id with spaces", { id: "a b c" }],
    ["too many tags", { tags: Array.from({ length: 21 }, (_, i) => `t${i}`) }],
  ])("rejects %s", (_name, over) => {
    expect(() => newPost(over as never)).toThrow(ActionError);
  });
  it("only allows known community slugs and company symbols", () => {
    expect(() => V.parseJoin({ slug: "made-up" })).toThrow(ActionError);
    expect(V.parseFollowCompany({ symbol: "reliance" }).symbol).toBe("RELIANCE");
    expect(() => V.parseFollowCompany({ symbol: "ZZZZ" })).toThrow(ActionError);
  });
  it("blocks guest- and malformed usernames at sign-in", () => {
    expect(() => V.parseSignIn({ username: "guest-abc123" })).toThrow(ActionError);
    expect(() => V.parseSignIn({ username: "a b" })).toThrow(ActionError);
    expect(V.parseSignIn({ username: " ValueHunter " }).username).toBe("ValueHunter");
  });
  it("validates sign-up and sign-in with email and password", () => {
    const ok = { username: " ValueHunter ", email: " Me@Example.COM ", password: "longenough1" };
    expect(V.parseSignUp(ok)).toEqual({
      username: "ValueHunter",
      email: "me@example.com",
      password: "longenough1",
    });
    expect(() => V.parseSignUp({ ...ok, password: "short" })).toThrow(ActionError);
    expect(() => V.parseSignUp({ ...ok, email: "not-an-email" })).toThrow(ActionError);
    // addresses containing "s", dots, plus tags and subdomains are all fine
    for (const good of [
      "abhijnads16@gmail.com",
      "thekingofasgard1268@gmail.com",
      "first.last+tag@mail.example.co.in",
      "s@s.ss",
    ]) {
      expect(V.parseSignUp({ ...ok, email: good }).email).toBe(good);
    }
    // whitespace, a missing domain or a missing dot are not
    for (const badEmail of ["a b@c.com", "a@b", "a@.com", "@b.com", "a@b..", "a@b.c"]) {
      expect(() => V.parseSignUp({ ...ok, email: badEmail }), badEmail).toThrow(ActionError);
    }
    expect(() => V.parseSignUp({ ...ok, username: "guest-abc123" })).toThrow(ActionError);
    expect(() => V.parseSignUp({ ...ok, password: "x".repeat(73) })).toThrow(ActionError);
    // log in with an email address (normalised) or a username (kept as typed)
    expect(V.parseLogin({ identifier: " A@b.co ", password: "x" })).toEqual({
      identifier: "a@b.co",
      password: "x",
    });
    expect(V.parseLogin({ identifier: "GodOfThunder", password: "x" })).toEqual({
      identifier: "GodOfThunder",
      password: "x",
    });
    expect(() => V.parseLogin({ identifier: "A@b.co", password: "" })).toThrow(ActionError);
    expect(() => V.parseLogin({ identifier: "a b", password: "x" })).toThrow(ActionError);
    expect(() => V.parseLogin({ identifier: "not@valid", password: "x" })).toThrow(ActionError);
    expect(() => V.parseLogin({ identifier: "", password: "x" })).toThrow(ActionError);
  });
  it("accepts the seeded short ids", () => {
    expect(V.parseId({ id: "p2" }).id).toBe("p2");
  });
});

describe.skipIf(!hasDb)("actions (database)", () => {
  it("bootstraps the seeded content with an empty personal state", async () => {
    const me = await makeUser({ guest: true });
    const b = await A.bootstrap(me);
    expect(b.posts.length).toBeGreaterThanOrEqual(24);
    expect(Object.values(b.commentCounts).reduce((a, n) => a + n, 0)).toBeGreaterThanOrEqual(20);
    expect(b.mine.bookmarks).toEqual([]);
    expect(b.mine.postVotes).toEqual({});
    expect(b.me.username).toBe(me.username);
  });

  it("toggles a vote and shows it to other users but not double-counted for the voter", async () => {
    const a = await makeUser();
    const b = await makeUser();
    const before = (await A.bootstrap(b)).posts.find((p) => p.id === "p1")!.votes;

    await A.castVote(a, V.parseVote({ kind: "post", id: "p1", dir: 1 }));
    expect((await A.bootstrap(b)).posts.find((p) => p.id === "p1")!.votes).toBe(before + 1);
    const mine = await A.bootstrap(a);
    expect(mine.mine.postVotes["p1"]).toBe(1);
    expect(mine.posts.find((p) => p.id === "p1")!.votes).toBe(before); // client adds its own vote

    await A.castVote(a, V.parseVote({ kind: "post", id: "p1", dir: 1 })); // same direction = undo
    expect((await A.bootstrap(b)).posts.find((p) => p.id === "p1")!.votes).toBe(before);
    await A.castVote(a, V.parseVote({ kind: "post", id: "p1", dir: -1 }));
    expect((await A.bootstrap(b)).posts.find((p) => p.id === "p1")!.votes).toBe(before - 1);
  });

  it("returns a friendly 404 when voting on something that doesn't exist", async () => {
    const a = await makeUser();
    await asRejects(A.castVote(a, V.parseVote({ kind: "post", id: "nope", dir: 1 })), 404);
  });

  it("toggles bookmarks, joins, company and user follows per user", async () => {
    const a = await makeUser();
    const b = await makeUser();
    await A.toggleBookmark(a, V.parseId({ id: "p2" }));
    await A.toggleJoin(a, V.parseJoin({ slug: "cryptocurrency" }));
    await A.toggleFollowCompany(a, V.parseFollowCompany({ symbol: "TCS" }));
    await A.toggleFollowUser(a, V.parseUsername({ username: "MarketObserver" }));
    const s = (await A.bootstrap(a)).mine;
    expect(s.bookmarks).toContain("p2");
    expect(s.joined).toContain("cryptocurrency");
    expect(s.followedCompanies).toContain("TCS");
    expect(s.followedUsers).toContain("MarketObserver");
    expect((await A.bootstrap(b)).mine.bookmarks).not.toContain("p2");

    await A.toggleBookmark(a, V.parseId({ id: "p2" }));
    expect((await A.bootstrap(a)).mine.bookmarks).not.toContain("p2");
  });

  it("ignores following yourself", async () => {
    const a = await makeUser();
    await A.toggleFollowUser(a, V.parseUsername({ username: a.username }));
    expect((await A.bootstrap(a)).mine.followedUsers).toEqual([]);
  });

  it("creates a post that others can see, and rejects a duplicate id", async () => {
    const a = await makeUser();
    const b = await makeUser();
    const input = newPost({ title: "A brand new discussion title" });
    await A.createPost(a, input);
    const seen = (await A.bootstrap(b)).posts.find((p) => p.id === input.id);
    expect(seen?.author).toBe(a.username);
    expect(seen?.local).toBe(true);
    expect(seen?.votes).toBe(1);
    await asRejects(A.createPost(a, input), 409);
  });

  it("creates threaded comments and rejects orphans", async () => {
    const a = await makeUser();
    const post = newPost();
    await A.createPost(a, post);
    const top = V.parseCreateComment({
      id: uniq("c"),
      postId: post.id,
      parentId: null,
      body: "First!",
    });
    await A.createComment(a, top);
    await A.createComment(
      a,
      V.parseCreateComment({ id: uniq("c"), postId: post.id, parentId: top.id, body: "A reply" }),
    );
    const thread = await A.getComments(a, V.parsePostId({ postId: post.id }));
    expect(thread).toHaveLength(2);
    expect(thread.find((c) => c.parentId === top.id)).toBeTruthy();

    await asRejects(
      A.createComment(
        a,
        V.parseCreateComment({ id: uniq("c"), postId: "nope", parentId: null, body: "Hi" }),
      ),
      404,
    );
  });

  it("keeps drafts private to their owner", async () => {
    const a = await makeUser();
    const b = await makeUser();
    const id = uniq("d");
    const draft = (title: string) =>
      V.parseDraft({
        id,
        mode: "quick",
        title,
        body: "",
        community: "",
        flair: "Discussion",
        companies: [],
      });
    await A.upsertDraft(a, draft("Mine"));
    await A.upsertDraft(b, draft("Hijacked"));
    expect((await A.bootstrap(a)).mine.drafts[0]?.title).toBe("Mine");
    expect((await A.bootstrap(b)).mine.drafts).toEqual([]);
    await A.removeDraft(b, V.parseId({ id }));
    expect((await A.bootstrap(a)).mine.drafts).toHaveLength(1);
  });

  it("hides a post only for the user who hid it", async () => {
    const a = await makeUser();
    const b = await makeUser();
    await A.hidePost(a, V.parseId({ id: "p3" }));
    expect((await A.bootstrap(a)).posts.some((p) => p.id === "p3")).toBe(false);
    expect((await A.bootstrap(b)).posts.some((p) => p.id === "p3")).toBe(true);
  });

  it("upgrades a guest on sign-in, refuses seeded names, and switches to existing names", async () => {
    const guest = await makeUser({ guest: true });
    const name = uniq("n").slice(0, 16);
    expect((await A.signIn(guest, V.parseSignIn({ username: name }))).kind).toBe("renamed");

    const other = await makeUser({ guest: true });
    await asRejects(A.signIn(other, V.parseSignIn({ username: "MarketObserver" })), 403);
    const out = await A.signIn(other, V.parseSignIn({ username: name }));
    expect(out.kind).toBe("switch");
  });

  it("rate-limits posting", async () => {
    const a = await makeUser();
    for (let i = 0; i < 10; i++) await A.createPost(a, newPost());
    await asRejects(A.createPost(a, newPost()), 429);
  });

  it("refuses writes from suspended accounts", async () => {
    const a = { ...(await makeUser()), banned: true };
    await asRejects(A.createPost(a, newPost()), 403);
    await asRejects(A.castVote(a, V.parseVote({ kind: "post", id: "p1", dir: 1 })), 403);
  });
});
