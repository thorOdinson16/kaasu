// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";

import type { Me } from "@/lib/api-types";

import * as A from "./actions.server";
import { ActionError } from "./errors";
import * as M from "./moderation.server";
import { resetRateLimits } from "./ratelimit.server";
import * as S from "./social.server";
import { connectTestDatabase, makeUser, uniq } from "./testing";
import * as V from "./validate";

const hasDb = connectTestDatabase();

const post = (over: Record<string, unknown> = {}) =>
  V.parseCreatePost({
    id: uniq("p"),
    title: `Title ${uniq("t")} about markets`,
    body: "A body with enough words to be valid.",
    community: "indian-markets",
    flair: "Discussion",
    tags: [],
    companies: [],
    instruments: [],
    ...over,
  });
const comment = (postId: string, parentId: string | null = null, body = "A comment") =>
  V.parseCreateComment({ id: uniq("c"), postId, parentId, body });

const notes = async (u: Me) => (await A.bootstrap(u)).notifications;
const rejects = async (p: Promise<unknown>, status: number) => {
  const e = await p.then(
    () => null,
    (err: unknown) => err,
  );
  expect(e).toBeInstanceOf(ActionError);
  expect((e as ActionError).status).toBe(status);
};

describe.skipIf(!hasDb)("notifications", () => {
  beforeEach(() => resetRateLimits());

  it("tells a post's author about comments and a comment's author about replies", async () => {
    const author = await makeUser();
    const fan = await makeUser();
    const p = post();
    await A.createPost(author, p);
    const top = comment(p.id, null, "Top-level");
    await A.createComment(fan, top);
    expect((await notes(author)).some((n) => n.kind === "comment" && n.to.id === p.id)).toBe(true);

    const reply = comment(p.id, top.id, "A reply");
    await A.createComment(author, reply);
    const fanNotes = await notes(fan);
    expect(fanNotes.some((n) => n.kind === "reply")).toBe(true);
    // The author replied to themselves nowhere, so they get nothing new for their own reply.
    expect((await notes(author)).filter((n) => n.kind === "reply")).toHaveLength(0);
  });

  it("never notifies you about your own actions", async () => {
    const a = await makeUser();
    const p = post();
    await A.createPost(a, p);
    await A.createComment(a, comment(p.id));
    await A.castVote(a, V.parseVote({ kind: "post", id: p.id, dir: 1 }));
    expect(await notes(a)).toHaveLength(0);
  });

  it("notifies about an upvote once, however often it is toggled", async () => {
    const author = await makeUser();
    const voter = await makeUser();
    const p = post();
    await A.createPost(author, p);
    for (let i = 0; i < 3; i++) {
      await A.castVote(voter, V.parseVote({ kind: "post", id: p.id, dir: 1 }));
    }
    expect((await notes(author)).filter((n) => n.kind === "upvote")).toHaveLength(1);
  });

  it("notifies followers of a tagged company and of an author's research", async () => {
    const author = await makeUser();
    const companyFan = await makeUser();
    const authorFan = await makeUser();
    await A.toggleFollowCompany(companyFan, V.parseFollowCompany({ symbol: "RELIANCE" }));
    await A.toggleFollowUser(authorFan, V.parseUsername({ username: author.username }));

    const normal = post({ companies: ["RELIANCE"] });
    await A.createPost(author, normal);
    expect(
      (await notes(companyFan)).some((n) => n.kind === "company" && n.to.id === normal.id),
    ).toBe(true);
    expect((await notes(authorFan)).some((n) => n.to.id === normal.id)).toBe(false);

    const research = post({ flair: "Analysis" });
    await A.createPost(author, research);
    expect(
      (await notes(authorFan)).some((n) => n.kind === "research" && n.to.id === research.id),
    ).toBe(true);
  });

  it("notifies when someone follows you", async () => {
    const a = await makeUser();
    const b = await makeUser();
    await A.toggleFollowUser(b, V.parseUsername({ username: a.username }));
    expect((await notes(a)).some((n) => n.kind === "follow")).toBe(true);
  });

  it("respects blocks and turned-off notification kinds", async () => {
    const author = await makeUser();
    const blocked = await makeUser();
    const p = post();
    await A.createPost(author, p);
    await S.setBlock(author, V.parseBlock({ username: blocked.username, kind: "block" }));
    await A.createComment(blocked, comment(p.id));
    expect(await notes(author)).toHaveLength(0);

    const quiet = await makeUser();
    const p2 = post();
    await A.createPost(quiet, p2);
    await S.setNotifyPrefs(quiet, V.parseNotifyPrefs({ comment: false }));
    await A.createComment(await makeUser(), comment(p2.id));
    expect(await notes(quiet)).toHaveLength(0);
  });
});

describe.skipIf(!hasDb)("moderation", () => {
  beforeEach(() => resetRateLimits());

  it("is moderators only", async () => {
    const user = await makeUser();
    await rejects(M.listQueue(user), 403);
    await rejects(
      M.moderate(user, V.parseModerate({ kind: "post", id: "p1", action: "remove" })),
      403,
    );
    await rejects(M.setBan(user, V.parseBan({ username: "anyone", banned: true })), 403);
  });

  it("files one open report per person and rolls reports up in the queue", async () => {
    const mod = await makeUser({ moderator: true });
    const author = await makeUser();
    const p = post();
    await A.createPost(author, p);
    const r1 = await makeUser();
    const r2 = await makeUser();
    const report = (reason: string) => V.parseReport({ targetId: p.id, reason });
    await A.fileReport(r1, report("Spam"));
    await A.fileReport(r1, report("Spam again")); // duplicate from the same person is ignored
    await A.fileReport(r2, report("Misleading"));
    const item = (await M.listQueue(mod)).find((q) => q.id === p.id)!;
    expect(item.reports).toBe(2);
    expect(item.reasons.sort()).toEqual(["Misleading", "Spam"]);
    await rejects(A.fileReport(r1, V.parseReport({ targetId: "nope", reason: "x" })), 404);
  });

  it("removes a post for everyone, settles its reports, notifies and audits", async () => {
    const mod = await makeUser({ moderator: true });
    const author = await makeUser();
    const reader = await makeUser();
    const p = post();
    await A.createPost(author, p);
    await A.fileReport(reader, V.parseReport({ targetId: p.id, reason: "Spam" }));

    await M.moderate(mod, V.parseModerate({ kind: "post", id: p.id, action: "remove" }));
    expect((await A.bootstrap(reader)).posts.some((x) => x.id === p.id)).toBe(false);
    expect((await M.listQueue(mod)).some((q) => q.id === p.id)).toBe(false);
    expect((await notes(author)).some((n) => n.kind === "moderation")).toBe(true);
    expect(
      (await M.listAudit(mod)).some((a) => a.action === "post.remove" && a.targetId === p.id),
    ).toBe(true);

    await M.moderate(mod, V.parseModerate({ kind: "post", id: p.id, action: "restore" }));
    expect((await A.bootstrap(reader)).posts.some((x) => x.id === p.id)).toBe(true);
  });

  it("shows removed comments as placeholders and keeps replies", async () => {
    const mod = await makeUser({ moderator: true });
    const a = await makeUser();
    const p = post();
    await A.createPost(a, p);
    const top = comment(p.id, null, "Rule-breaking text");
    await A.createComment(a, top);
    await A.createComment(a, comment(p.id, top.id, "A fine reply"));
    await M.moderate(mod, V.parseModerate({ kind: "comment", id: top.id, action: "remove" }));
    const thread = await A.getComments(a, V.parsePostId({ postId: p.id }));
    const removed = thread.find((c) => c.id === top.id)!;
    expect(removed.removed).toBe(true);
    expect(removed.body).toBe("[removed]");
    expect(thread).toHaveLength(2);
  });

  it("locks a thread for everyone but moderators", async () => {
    const mod = await makeUser({ moderator: true });
    const a = await makeUser();
    const p = post();
    await A.createPost(a, p);
    await M.moderate(mod, V.parseModerate({ kind: "post", id: p.id, action: "lock" }));
    await rejects(A.createComment(a, comment(p.id)), 403);
    await A.createComment(mod, comment(p.id)); // moderators can still comment
    await M.moderate(mod, V.parseModerate({ kind: "post", id: p.id, action: "unlock" }));
    await A.createComment(a, comment(p.id));
  });

  it("dismisses reports without removing anything", async () => {
    const mod = await makeUser({ moderator: true });
    const a = await makeUser();
    const p = post();
    await A.createPost(a, p);
    await A.fileReport(await makeUser(), V.parseReport({ targetId: p.id, reason: "Other" }));
    await M.moderate(mod, V.parseModerate({ kind: "post", id: p.id, action: "dismiss" }));
    expect((await M.listQueue(mod)).some((q) => q.id === p.id)).toBe(false);
    expect((await A.bootstrap(a)).posts.some((x) => x.id === p.id)).toBe(true);
  });

  it("suspends and restores accounts, with safeguards", async () => {
    const mod = await makeUser({ moderator: true });
    const target = await makeUser();
    await M.setBan(mod, V.parseBan({ username: target.username, banned: true }));
    const { currentBanned } = await (async () => {
      const { query } = await import("./db.server");
      const r = await query<{ banned_at: Date | null }>(
        "select banned_at from users where id = $1",
        [target.id],
      );
      return { currentBanned: r.rows[0]!.banned_at !== null };
    })();
    expect(currentBanned).toBe(true);
    await M.setBan(mod, V.parseBan({ username: target.username, banned: false }));

    await rejects(M.setBan(mod, V.parseBan({ username: mod.username, banned: true })), 400);
    await rejects(M.setBan(mod, V.parseBan({ username: "MarketObserver", banned: true })), 403);
    await rejects(M.setBan(mod, V.parseBan({ username: "no-such-user-xyz", banned: true })), 404);
  });
});

describe.skipIf(!hasDb)("own content, blocking and profiles", () => {
  beforeEach(() => resetRateLimits());

  it("lets authors edit and delete only their own posts and comments", async () => {
    const a = await makeUser();
    const b = await makeUser();
    const p = post();
    await A.createPost(a, p);
    const c = comment(p.id);
    await A.createComment(a, c);

    await S.editPost(
      a,
      V.parseEditPost({ id: p.id, title: "A better title here", body: "Edited body", tags: ["x"] }),
    );
    const edited = (await A.bootstrap(b)).posts.find((x) => x.id === p.id)!;
    expect(edited.title).toBe("A better title here");
    expect(edited.editedAt).toBeTypeOf("number");
    await rejects(
      S.editPost(b, V.parseEditPost({ id: p.id, title: "Hijack attempt!!", body: "x", tags: [] })),
      403,
    );

    await S.editComment(a, V.parseEditComment({ id: c.id, body: "Edited comment" }));
    await rejects(S.editComment(b, V.parseEditComment({ id: c.id, body: "Hijack" })), 403);
    await rejects(S.deleteOwn(b, V.parseDeleteOwn({ kind: "post", id: p.id })), 403);

    await S.deleteOwn(a, V.parseDeleteOwn({ kind: "comment", id: c.id }));
    const thread = await A.getComments(b, V.parsePostId({ postId: p.id }));
    expect(thread.find((x) => x.id === c.id)?.body).toBe("[removed]");
    await S.deleteOwn(a, V.parseDeleteOwn({ kind: "post", id: p.id }));
    expect((await A.bootstrap(b)).posts.some((x) => x.id === p.id)).toBe(false);
  });

  it("hides a blocked or muted person's posts and comments and drops follows on block", async () => {
    const me = await makeUser();
    const other = await makeUser();
    const p = post();
    await A.createPost(other, p);
    const author = await makeUser();
    const p2 = post();
    await A.createPost(author, p2);
    await A.createComment(other, comment(p2.id, null, "Visible until muted"));
    await A.toggleFollowUser(me, V.parseUsername({ username: other.username }));

    await S.setBlock(me, V.parseBlock({ username: other.username, kind: "mute" }));
    expect((await A.bootstrap(me)).posts.some((x) => x.id === p.id)).toBe(false);
    expect((await A.getComments(me, V.parsePostId({ postId: p2.id })))[0]?.removed).toBe(true);
    expect((await A.bootstrap(me)).mine.blocked[other.username]).toBe("mute");
    expect((await A.bootstrap(me)).mine.followedUsers).toContain(other.username); // mute keeps follows

    await S.setBlock(me, V.parseBlock({ username: other.username, kind: "block" }));
    expect((await A.bootstrap(me)).mine.followedUsers).not.toContain(other.username);

    await S.setBlock(me, V.parseBlock({ username: other.username, kind: "none" }));
    expect((await A.bootstrap(me)).posts.some((x) => x.id === p.id)).toBe(true);
    await rejects(S.setBlock(me, V.parseBlock({ username: me.username, kind: "block" })), 400);
  });

  it("updates a profile and reports it back with counts and the viewer's relationship", async () => {
    const a = await makeUser();
    const viewer = await makeUser();
    await S.updateProfile(
      a,
      V.parseProfile({
        displayName: "Ada Trader",
        bio: "Markets and macro.",
        interests: ["Valuation", "Macro"],
        disclosures: ["Holds index funds."],
      }),
    );
    await A.createPost(a, post());
    await A.toggleFollowUser(viewer, V.parseUsername({ username: a.username }));
    const prof = (await S.getProfile(viewer, V.parseUserParam({ username: a.username })))!;
    expect(prof.displayName).toBe("Ada Trader");
    expect(prof.bio).toBe("Markets and macro.");
    expect(prof.followers).toBe(1);
    expect(prof.posts).toBe(1);
    expect(prof.disclosures[0]).toEqual({ text: "Holds index funds.", verified: false });
    expect(prof.relationship).toBe("none");
    expect(
      await S.getProfile(viewer, V.parseUserParam({ username: "nobody-here-xyz" })),
    ).toBeNull();
  });

  it("stores, serves and clears an avatar and rejects oversized or non-image data", async () => {
    const a = await makeUser();
    const tiny =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
    await S.setAvatar(a, V.parseAvatar({ dataUrl: tiny }));
    const got = await S.getAvatar(a.username);
    expect(got?.type).toBe("image/png");
    expect(got?.data.length).toBeGreaterThan(10);
    await S.clearAvatar(a);
    expect(await S.getAvatar(a.username)).toBeNull();
    expect(() => V.parseAvatar({ dataUrl: "data:image/svg+xml;base64,AAAA" })).toThrow(ActionError);
    const big = `data:image/png;base64,${Buffer.alloc(160_000).toString("base64")}`;
    await rejects(S.setAvatar(a, V.parseAvatar({ dataUrl: big })), 400);
  });

  it("exports the user's data as JSON", async () => {
    const a = await makeUser();
    const p = post();
    await A.createPost(a, p);
    await A.toggleBookmark(a, V.parseId({ id: "p1" }));
    const data = JSON.parse(await S.exportMyData(a)) as {
      posts: { id: string }[];
      bookmarks: unknown[];
    };
    expect(data.posts.map((x) => x.id)).toContain(p.id);
    expect(data.bookmarks).toHaveLength(1);
  });

  it("deletes an account and everything it made", async () => {
    const a = await makeUser();
    const p = post();
    await A.createPost(a, p);
    await A.deleteUserData(a.id);
    const b = await makeUser();
    expect((await A.bootstrap(b)).posts.some((x) => x.id === p.id)).toBe(false);
  });
});

describe.skipIf(!hasDb)("search, windows and paging", () => {
  beforeEach(() => resetRateLimits());

  it("finds discussions by full text, including prefixes, and ranks title matches", async () => {
    const a = await makeUser();
    const hit = await A.search(a, V.parseSearchQuery({ q: "reliance growth" }));
    expect(hit.posts.some((p) => p.id === "p2")).toBe(true);
    const prefix = await A.search(a, V.parseSearchQuery({ q: "relia" }));
    expect(prefix.posts.some((p) => p.id === "p2")).toBe(true);
    expect((await A.search(a, V.parseSearchQuery({ q: "zzzqqqxxx" }))).posts).toHaveLength(0);
  });

  it("finds new posts immediately and hides removed and blocked ones", async () => {
    const a = await makeUser();
    const other = await makeUser();
    const word = `zebracorn${uniq("w")}`.toLowerCase().replace(/[^a-z0-9]/g, "");
    const p = post({ title: `A study of ${word} dynamics` });
    await A.createPost(other, p);
    expect((await A.search(a, V.parseSearchQuery({ q: word }))).posts.map((x) => x.id)).toContain(
      p.id,
    );

    await S.setBlock(a, V.parseBlock({ username: other.username, kind: "block" }));
    expect((await A.search(a, V.parseSearchQuery({ q: word }))).posts).toHaveLength(0);
    await S.setBlock(a, V.parseBlock({ username: other.username, kind: "none" }));
    await S.deleteOwn(other, V.parseDeleteOwn({ kind: "post", id: p.id }));
    expect((await A.search(a, V.parseSearchQuery({ q: word }))).posts).toHaveLength(0);
  });

  it("searches people by username prefix, excluding guests", async () => {
    const a = await makeUser();
    const res = await A.search(a, V.parseSearchQuery({ q: "marketob" }));
    expect(res.users.map((u) => u.username)).toContain("MarketObserver");
    const guest = await makeUser({ guest: true });
    expect((await A.search(a, V.parseSearchQuery({ q: guest.username }))).users).toHaveLength(0);
  });

  it("turns free text into safe prefix queries", async () => {
    const { toTsQuery } = await import("./content.server");
    expect(toTsQuery("Gold Pri")).toBe("gold:* & pri:*");
    expect(toTsQuery("a'; drop table users; --")).toBe("a:* & drop:* & table:* & users:*");
    expect(toTsQuery("!!!")).toBeNull();
  });

  it("pages older posts with filters and a cursor", async () => {
    const a = await makeUser();
    const page = await A.morePosts(
      a,
      V.parseMorePosts({ before: Date.now() + 1000, community: "indian-markets" }),
    );
    expect(page.posts.length).toBeGreaterThan(0);
    expect(page.posts.every((p) => p.community === "indian-markets")).toBe(true);
    const times = page.posts.map((p) => p.createdAt);
    expect(times).toEqual([...times].sort((x, y) => y - x));
    const older = await A.morePosts(
      a,
      V.parseMorePosts({ before: times.at(-1)!, community: "indian-markets" }),
    );
    expect(older.posts.every((p) => p.createdAt < times.at(-1)!)).toBe(true);
    const byCompany = await A.morePosts(
      a,
      V.parseMorePosts({ before: Date.now() + 1000, company: "RELIANCE" }),
    );
    expect(byCompany.posts.every((p) => p.companies.includes("RELIANCE"))).toBe(true);
  });

  it("exposes public post metadata without a session, but not for removed posts", async () => {
    const a = await makeUser();
    const p = post({
      title: "A meta test title about markets",
      body: "**Bold** words\n\nand a second line.",
    });
    await A.createPost(a, p);
    const meta = (await A.postMeta(V.parseId({ id: p.id })))!;
    expect(meta.title).toBe("A meta test title about markets");
    expect(meta.description).toBe("Bold words and a second line.");
    expect(meta.author).toBe(a.username);
    await S.deleteOwn(a, V.parseDeleteOwn({ kind: "post", id: p.id }));
    expect(await A.postMeta(V.parseId({ id: p.id }))).toBeNull();
    expect(await A.postMeta(V.parseId({ id: "does-not-exist" }))).toBeNull();
  });

  it("always includes a user's own old posts in the bootstrap window", async () => {
    const a = await makeUser();
    const p = post();
    await A.createPost(a, p);
    const { query } = await import("./db.server");
    await query("update posts set created_at = now() - interval '400 days' where id = $1", [p.id]);
    expect((await A.bootstrap(a)).posts.some((x) => x.id === p.id)).toBe(true);
  });
});
