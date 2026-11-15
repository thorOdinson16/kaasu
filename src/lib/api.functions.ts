import { createServerFn } from "@tanstack/react-start";

import { communityBySlug } from "@/data/communities";
import { companyBySymbol } from "@/data/companies";
import { endSession, requireUser, startSession } from "@/server/auth.server";
import { query } from "@/server/db.server";

import type { Bootstrap, Draft, MyState } from "./api-types";
import { FLAIRS, type Comment, type Flair, type Post, type ResearchBody } from "./types";

/* Server functions: the app's whole backend API. Every one runs as the cookie-session user. */

// ── tiny validators (no schema library) ────────────────────────────────────────────────────
const bad = (what: string): never => {
  throw new Error(`Invalid ${what}`);
};
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const str = (v: unknown, what: string, max: number, min = 0): string => {
  if (typeof v !== "string" || v.length > max || v.trim().length < min) return bad(what);
  return v;
};
const optStr = (v: unknown, what: string, max: number): string | null =>
  v === undefined || v === null || v === "" ? null : str(v, what, max);
const strArr = (v: unknown, what: string, maxItems: number, maxLen: number): string[] => {
  if (!Array.isArray(v) || v.length > maxItems) return bad(what);
  return v.map((x) => str(x, what, maxLen));
};
const idOf = (v: unknown, what = "id") => {
  const s = str(v, what, 40, 1);
  return /^[A-Za-z0-9_-]+$/.test(s) ? s : bad(what);
};
const dirOf = (v: unknown): 1 | -1 => (v === 1 || v === -1 ? v : bad("vote"));

// ── bootstrap: everything the app needs to render, in one round trip ──────────────────────
interface PostRow {
  id: string;
  author: string;
  is_seed: boolean;
  community: string;
  flair: Flair;
  title: string;
  body: string;
  tags: string[];
  companies: string[];
  instruments: string[];
  news_id: string | null;
  research: ResearchBody | null;
  image: string | null;
  link: string | null;
  votes: number;
  saves: number;
  created_at: Date;
}
interface CommentRow {
  id: string;
  post_id: string;
  parent_id: string | null;
  author: string;
  is_seed: boolean;
  body: string;
  votes: number;
  created_at: Date;
}

export const getBootstrap = createServerFn({ method: "GET" }).handler(
  async (): Promise<Bootstrap> => {
    const me = await requireUser();
    const [posts, comments, pv, cv, bm, jm, fc, fu, dr, nr, hd, wl] = await Promise.all([
      query<PostRow>(
        `select p.id, u.username as author, u.is_seed, p.community, p.flair, p.title, p.body,
                p.tags, p.companies, p.instruments, p.news_id, p.research, p.image, p.link,
                p.created_at,
                (p.base_votes + coalesce((select sum(value) from post_votes v
                   where v.post_id = p.id and v.user_id <> $1), 0))::int as votes,
                (p.base_saves + (select count(*) from bookmarks b
                   where b.post_id = p.id and b.user_id <> $1))::int as saves
           from posts p join users u on u.id = p.author_id
          where p.id not in (select post_id from hidden_posts where user_id = $1)
          order by p.created_at desc`,
        [me.id],
      ),
      query<CommentRow>(
        `select c.id, c.post_id, c.parent_id, u.username as author, u.is_seed, c.body, c.created_at,
                (c.base_votes + coalesce((select sum(value) from comment_votes v
                   where v.comment_id = c.id and v.user_id <> $1), 0))::int as votes
           from comments c join users u on u.id = c.author_id
          order by c.created_at`,
        [me.id],
      ),
      query<{ post_id: string; value: 1 | -1 }>(
        "select post_id, value from post_votes where user_id = $1",
        [me.id],
      ),
      query<{ comment_id: string; value: 1 | -1 }>(
        "select comment_id, value from comment_votes where user_id = $1",
        [me.id],
      ),
      query<{ post_id: string }>("select post_id from bookmarks where user_id = $1", [me.id]),
      query<{ community: string }>("select community from community_members where user_id = $1", [
        me.id,
      ]),
      query<{ symbol: string }>("select symbol from company_follows where user_id = $1", [me.id]),
      query<{ username: string }>(
        `select u.username from user_follows f join users u on u.id = f.followed_id
          where f.follower_id = $1`,
        [me.id],
      ),
      query<{ id: string; saved_at: Date; data: Omit<Draft, "id" | "savedAt"> }>(
        "select id, saved_at, data from drafts where user_id = $1 order by saved_at desc",
        [me.id],
      ),
      query<{ notification_id: string }>(
        "select notification_id from notification_reads where user_id = $1",
        [me.id],
      ),
      query<{ post_id: string }>("select post_id from hidden_posts where user_id = $1", [me.id]),
      query<{ plan: string }>("select plan from waitlist where user_id = $1", [me.id]),
    ]);

    const mine: MyState = {
      postVotes: Object.fromEntries(pv.rows.map((r) => [r.post_id, r.value])),
      commentVotes: Object.fromEntries(cv.rows.map((r) => [r.comment_id, r.value])),
      bookmarks: bm.rows.map((r) => r.post_id),
      joined: jm.rows.map((r) => r.community),
      followedCompanies: fc.rows.map((r) => r.symbol),
      followedUsers: fu.rows.map((r) => r.username),
      drafts: dr.rows.map((r) => ({ ...r.data, id: r.id, savedAt: r.saved_at.getTime() })),
      readNotifications: nr.rows.map((r) => r.notification_id),
      hidden: hd.rows.map((r) => r.post_id),
      waitlist: wl.rows.map((r) => r.plan),
    };

    return {
      me,
      mine,
      posts: posts.rows.map((r): Post => ({
        id: r.id,
        author: r.author,
        community: r.community,
        flair: r.flair,
        title: r.title,
        body: r.body,
        tags: r.tags,
        companies: r.companies,
        instruments: r.instruments,
        votes: r.votes,
        saves: r.saves,
        createdAt: r.created_at.getTime(),
        ...(r.news_id ? { newsId: r.news_id } : {}),
        ...(r.research ? { research: r.research } : {}),
        ...(r.image ? { image: r.image } : {}),
        ...(r.link ? { link: r.link } : {}),
        ...(r.is_seed ? {} : { local: true }),
      })),
      comments: comments.rows.map((r): Comment => ({
        id: r.id,
        postId: r.post_id,
        parentId: r.parent_id,
        author: r.author,
        body: r.body,
        votes: r.votes,
        createdAt: r.created_at.getTime(),
        ...(r.is_seed ? {} : { local: true }),
      })),
    };
  },
);

// ── votes, saves, follows, joins ──────────────────────────────────────────────────────────
export const castVote = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    if (!isObj(d)) return bad("input");
    const kind = d["kind"] === "comment" ? "comment" : d["kind"] === "post" ? "post" : bad("kind");
    return { kind, id: idOf(d["id"]), dir: dirOf(d["dir"]) };
  })
  .handler(async ({ data }) => {
    const me = await requireUser();
    const [table, col] =
      data.kind === "post" ? ["post_votes", "post_id"] : ["comment_votes", "comment_id"];
    const cur = await query<{ value: number }>(
      `select value from ${table} where user_id = $1 and ${col} = $2`,
      [me.id, data.id],
    );
    if (cur.rows[0]?.value === data.dir) {
      await query(`delete from ${table} where user_id = $1 and ${col} = $2`, [me.id, data.id]);
    } else {
      await query(
        `insert into ${table} (user_id, ${col}, value) values ($1, $2, $3)
         on conflict (user_id, ${col}) do update set value = excluded.value`,
        [me.id, data.id, data.dir],
      );
    }
  });

const toggleRow = async (
  table: string,
  userCol: string,
  keyCol: string,
  userId: string,
  key: string,
) => {
  const del = await query(`delete from ${table} where ${userCol} = $1 and ${keyCol} = $2`, [
    userId,
    key,
  ]);
  if (del.rowCount === 0) {
    await query(
      `insert into ${table} (${userCol}, ${keyCol}) values ($1, $2) on conflict do nothing`,
      [userId, key],
    );
  }
};

export const toggleBookmark = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => ({ id: idOf(isObj(d) ? d["id"] : null) }))
  .handler(async ({ data }) => {
    const me = await requireUser();
    await toggleRow("bookmarks", "user_id", "post_id", me.id, data.id);
  });

export const toggleJoin = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const slug = idOf(isObj(d) ? d["slug"] : null, "community");
    return communityBySlug(slug) ? { slug } : bad("community");
  })
  .handler(async ({ data }) => {
    const me = await requireUser();
    await toggleRow("community_members", "user_id", "community", me.id, data.slug);
  });

export const toggleFollowCompany = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const symbol = str(isObj(d) ? d["symbol"] : null, "symbol", 20, 1);
    return companyBySymbol(symbol) ? { symbol: companyBySymbol(symbol)!.symbol } : bad("symbol");
  })
  .handler(async ({ data }) => {
    const me = await requireUser();
    await toggleRow("company_follows", "user_id", "symbol", me.id, data.symbol);
  });

export const toggleFollowUser = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => ({
    username: str(isObj(d) ? d["username"] : null, "user", 24, 3),
  }))
  .handler(async ({ data }) => {
    const me = await requireUser();
    const target = await query<{ id: string }>(
      "select id from users where lower(username) = lower($1)",
      [data.username],
    );
    const id = target.rows[0]?.id;
    if (!id || id === me.id) return;
    await toggleRow("user_follows", "follower_id", "followed_id", me.id, id);
  });

export const hidePost = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => ({ id: idOf(isObj(d) ? d["id"] : null) }))
  .handler(async ({ data }) => {
    const me = await requireUser();
    await query(
      `insert into hidden_posts (user_id, post_id) select $1, id from posts where id = $2
       on conflict do nothing`,
      [me.id, data.id],
    );
  });

// ── posts and comments ────────────────────────────────────────────────────────────────────
const research = (v: unknown): ResearchBody | null => {
  if (v === undefined || v === null) return null;
  if (!isObj(v)) return bad("research");
  const metrics = Array.isArray(v["metrics"]) ? v["metrics"].slice(0, 20) : [];
  return {
    thesis: str(v["thesis"] ?? "", "thesis", 10000),
    evidence: str(v["evidence"] ?? "", "evidence", 10000),
    assumptions: str(v["assumptions"] ?? "", "assumptions", 10000),
    risks: str(v["risks"] ?? "", "risks", 10000),
    sources: str(v["sources"] ?? "", "sources", 5000),
    horizon: str(v["horizon"] ?? "", "horizon", 100),
    metrics: metrics.map((m) =>
      isObj(m)
        ? {
            label: str(m["label"] ?? "", "metric", 100),
            value: str(m["value"] ?? "", "metric", 100),
          }
        : bad("metric"),
    ),
  };
};

export const createPost = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    if (!isObj(d)) return bad("post");
    const community = str(d["community"], "community", 60, 1);
    if (!communityBySlug(community)) return bad("community");
    const flair = FLAIRS.find((f) => f === d["flair"]) ?? bad("flair");
    const link = optStr(d["link"], "link", 500);
    if (link && !/^https?:\/\//i.test(link)) return bad("link");
    return {
      id: idOf(d["id"]),
      title: str(d["title"], "title", 300, 3),
      body: str(d["body"], "body", 20000),
      community,
      flair,
      tags: strArr(d["tags"], "tags", 20, 60),
      companies: strArr(d["companies"], "companies", 10, 20),
      instruments: strArr(d["instruments"], "instruments", 10, 20),
      newsId: optStr(d["newsId"], "newsId", 40),
      research: research(d["research"]),
      image: optStr(d["image"], "image", 2_000_000),
      link,
    };
  })
  .handler(async ({ data }) => {
    const me = await requireUser();
    await query(
      `insert into posts (id, author_id, community, flair, title, body, tags, companies,
                          instruments, news_id, research, image, link, base_votes)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13, 1)`,
      [
        data.id,
        me.id,
        data.community,
        data.flair,
        data.title,
        data.body,
        data.tags,
        data.companies,
        data.instruments,
        data.newsId,
        data.research ? JSON.stringify(data.research) : null,
        data.image,
        data.link,
      ],
    );
  });

export const createComment = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    if (!isObj(d)) return bad("comment");
    return {
      id: idOf(d["id"]),
      postId: idOf(d["postId"], "post"),
      parentId: d["parentId"] === null || d["parentId"] === undefined ? null : idOf(d["parentId"]),
      body: str(d["body"], "comment", 10000, 2),
    };
  })
  .handler(async ({ data }) => {
    const me = await requireUser();
    await query(
      `insert into comments (id, post_id, parent_id, author_id, body, base_votes)
       values ($1, $2, $3, $4, $5, 1)`,
      [data.id, data.postId, data.parentId, me.id, data.body],
    );
  });

// ── drafts, notifications, reports, waitlist ──────────────────────────────────────────────
export const upsertDraft = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    if (!isObj(d)) return bad("draft");
    const flair = FLAIRS.find((f) => f === d["flair"]) ?? bad("flair");
    return {
      id: idOf(d["id"]),
      data: {
        mode: d["mode"] === "analysis" ? "analysis" : "quick",
        title: str(d["title"] ?? "", "title", 300),
        body: str(d["body"] ?? "", "body", 20000),
        community: str(d["community"] ?? "", "community", 60),
        flair,
        companies: strArr(d["companies"] ?? [], "companies", 10, 20),
      },
    };
  })
  .handler(async ({ data }) => {
    const me = await requireUser();
    await query(
      `insert into drafts (id, user_id, data) values ($1, $2, $3)
       on conflict (id) do update set data = excluded.data, saved_at = now()
       where drafts.user_id = excluded.user_id`,
      [data.id, me.id, JSON.stringify(data.data)],
    );
  });

export const removeDraft = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => ({ id: idOf(isObj(d) ? d["id"] : null) }))
  .handler(async ({ data }) => {
    const me = await requireUser();
    await query("delete from drafts where id = $1 and user_id = $2", [data.id, me.id]);
  });

export const readNotifications = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => ({ ids: strArr(isObj(d) ? d["ids"] : null, "ids", 200, 60) }))
  .handler(async ({ data }) => {
    const me = await requireUser();
    await query(
      `insert into notification_reads (user_id, notification_id)
       select $1, unnest($2::text[]) on conflict do nothing`,
      [me.id, data.ids],
    );
  });

export const fileReport = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    if (!isObj(d)) return bad("report");
    return { targetId: idOf(d["targetId"], "target"), reason: str(d["reason"], "reason", 200, 1) };
  })
  .handler(async ({ data }) => {
    const me = await requireUser();
    await query("insert into reports (user_id, target_id, reason) values ($1, $2, $3)", [
      me.id,
      data.targetId,
      data.reason,
    ]);
  });

export const joinPlanWaitlist = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const plan = str(isObj(d) ? d["plan"] : null, "plan", 20, 1);
    return ["free", "plus", "pro"].includes(plan) ? { plan } : bad("plan");
  })
  .handler(async ({ data }) => {
    const me = await requireUser();
    await query("insert into waitlist (user_id, plan) values ($1, $2) on conflict do nothing", [
      me.id,
      data.plan,
    ]);
  });

// ── demo identity (replaced by Supabase Auth later) ───────────────────────────────────────
export const signInAs = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => {
    const username = str(isObj(d) ? d["username"] : null, "username", 24, 3).trim();
    if (!/^[A-Za-z0-9_-]{3,24}$/.test(username) || /^guest-/i.test(username))
      return bad("username");
    return { username };
  })
  .handler(async ({ data }) => {
    const me = await requireUser();
    const found = await query<{ id: string; is_seed: boolean; is_guest: boolean }>(
      "select id, is_seed, is_guest from users where lower(username) = lower($1)",
      [data.username],
    );
    const existing = found.rows[0];
    if (!existing) {
      // Upgrade this visitor's guest account in place, keeping everything they've done.
      await query(
        "update users set username = $2, display_name = $2, is_guest = false where id = $1",
        [me.id, data.username],
      );
      return;
    }
    if (existing.is_seed) throw new Error("That name belongs to a demo contributor.");
    if (existing.id === me.id) return;
    // Demo only: no password, so picking an existing name switches to that account.
    await endSession();
    await startSession(existing.id);
  });

export const signOutDemo = createServerFn({ method: "POST" }).handler(async () => {
  await endSession();
});

/** Deletes the current user and everything they created, then starts over as a new guest. */
export const resetMyData = createServerFn({ method: "POST" }).handler(async () => {
  const me = await requireUser();
  await endSession();
  await query("delete from users where id = $1 and is_seed = false", [me.id]);
});
