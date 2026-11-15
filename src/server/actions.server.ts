import type { Bootstrap, Draft, Me, MyState } from "@/lib/api-types";
import type { Comment, Flair, Post, ResearchBody } from "@/lib/types";

import { ActionError } from "./errors";
import { query } from "./db.server";
import { rateLimit, type Rule } from "./ratelimit.server";
import type * as V from "./validate";

/*
 * Business logic, independent of HTTP and cookies: every function takes the acting user.
 * `src/lib/api.functions.ts` wraps these as server functions; tests call them directly.
 */

type Input<F extends (d: unknown) => unknown> = ReturnType<F>;

/** Every write goes through here: suspended accounts are refused and abuse is rate-limited. */
export function gate(me: Me, rule: Rule) {
  if (me.banned) throw new ActionError("This account is suspended.", 403);
  rateLimit(me.id, rule);
}

// ── bootstrap: everything the app needs to render, in one round trip ─────────────────────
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

export const toPost = (r: PostRow): Post => ({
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
});

export const toComment = (r: CommentRow): Comment => ({
  id: r.id,
  postId: r.post_id,
  parentId: r.parent_id,
  author: r.author,
  body: r.body,
  votes: r.votes,
  createdAt: r.created_at.getTime(),
  ...(r.is_seed ? {} : { local: true }),
});

export async function bootstrap(me: Me): Promise<Bootstrap> {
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

  return { me, mine, posts: posts.rows.map(toPost), comments: comments.rows.map(toComment) };
}

// ── votes, saves, follows, joins ─────────────────────────────────────────────────────────
export async function castVote(me: Me, data: Input<typeof V.parseVote>) {
  gate(me, "vote");
  const [table, col] =
    data.kind === "post" ? ["post_votes", "post_id"] : ["comment_votes", "comment_id"];
  const cur = await query<{ value: number }>(
    `select value from ${table} where user_id = $1 and ${col} = $2`,
    [me.id, data.id],
  );
  if (cur.rows[0]?.value === data.dir) {
    await query(`delete from ${table} where user_id = $1 and ${col} = $2`, [me.id, data.id]);
    return;
  }
  try {
    await query(
      `insert into ${table} (user_id, ${col}, value) values ($1, $2, $3)
       on conflict (user_id, ${col}) do update set value = excluded.value`,
      [me.id, data.id, data.dir],
    );
  } catch (e) {
    if ((e as { code?: string }).code === "23503")
      throw new ActionError("That no longer exists.", 404);
    throw e;
  }
}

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

export async function toggleBookmark(me: Me, data: Input<typeof V.parseId>) {
  gate(me, "misc");
  try {
    await toggleRow("bookmarks", "user_id", "post_id", me.id, data.id);
  } catch (e) {
    if ((e as { code?: string }).code === "23503")
      throw new ActionError("That post no longer exists.", 404);
    throw e;
  }
}

export async function toggleJoin(me: Me, data: Input<typeof V.parseJoin>) {
  gate(me, "follow");
  await toggleRow("community_members", "user_id", "community", me.id, data.slug);
}

export async function toggleFollowCompany(me: Me, data: Input<typeof V.parseFollowCompany>) {
  gate(me, "follow");
  await toggleRow("company_follows", "user_id", "symbol", me.id, data.symbol);
}

export async function toggleFollowUser(me: Me, data: Input<typeof V.parseUsername>) {
  gate(me, "follow");
  const target = await query<{ id: string }>(
    "select id from users where lower(username) = lower($1)",
    [data.username],
  );
  const id = target.rows[0]?.id;
  if (!id || id === me.id) return;
  await toggleRow("user_follows", "follower_id", "followed_id", me.id, id);
}

export async function hidePost(me: Me, data: Input<typeof V.parseId>) {
  gate(me, "misc");
  await query(
    `insert into hidden_posts (user_id, post_id) select $1, id from posts where id = $2
     on conflict do nothing`,
    [me.id, data.id],
  );
}

// ── posts and comments ───────────────────────────────────────────────────────────────────
export async function createPost(me: Me, data: Input<typeof V.parseCreatePost>) {
  gate(me, "post");
  try {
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
  } catch (e) {
    if ((e as { code?: string }).code === "23505")
      throw new ActionError("That post already exists.", 409);
    throw e;
  }
}

export async function createComment(me: Me, data: Input<typeof V.parseCreateComment>) {
  gate(me, "comment");
  try {
    await query(
      `insert into comments (id, post_id, parent_id, author_id, body, base_votes)
       values ($1, $2, $3, $4, $5, 1)`,
      [data.id, data.postId, data.parentId, me.id, data.body],
    );
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "23503") throw new ActionError("That post or comment no longer exists.", 404);
    if (code === "23505") throw new ActionError("That comment already exists.", 409);
    throw e;
  }
}

// ── drafts, notifications, reports, waitlist ─────────────────────────────────────────────
export async function upsertDraft(me: Me, data: Input<typeof V.parseDraft>) {
  gate(me, "misc");
  await query(
    `insert into drafts (id, user_id, data) values ($1, $2, $3)
     on conflict (id) do update set data = excluded.data, saved_at = now()
     where drafts.user_id = excluded.user_id`,
    [data.id, me.id, JSON.stringify(data.data)],
  );
}

export async function removeDraft(me: Me, data: Input<typeof V.parseId>) {
  await query("delete from drafts where id = $1 and user_id = $2", [data.id, me.id]);
}

export async function readNotifications(me: Me, data: Input<typeof V.parseIds>) {
  await query(
    `insert into notification_reads (user_id, notification_id)
     select $1, unnest($2::text[]) on conflict do nothing`,
    [me.id, data.ids],
  );
}

export async function fileReport(me: Me, data: Input<typeof V.parseReport>) {
  gate(me, "report");
  await query("insert into reports (user_id, target_id, reason) values ($1, $2, $3)", [
    me.id,
    data.targetId,
    data.reason,
  ]);
}

export async function joinPlanWaitlist(me: Me, data: Input<typeof V.parseWaitlist>) {
  gate(me, "misc");
  await query("insert into waitlist (user_id, plan) values ($1, $2) on conflict do nothing", [
    me.id,
    data.plan,
  ]);
}

// ── demo identity (replaced by Supabase Auth later) ──────────────────────────────────────
export type SignInOutcome =
  { kind: "renamed" } | { kind: "same" } | { kind: "switch"; userId: string };

export async function signIn(me: Me, data: Input<typeof V.parseSignIn>): Promise<SignInOutcome> {
  gate(me, "signin");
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
    return { kind: "renamed" };
  }
  if (existing.is_seed) throw new ActionError("That name belongs to a demo contributor.", 403);
  if (existing.id === me.id) return { kind: "same" };
  // Demo only: no password, so picking an existing name switches to that account.
  return { kind: "switch", userId: existing.id };
}

/** Deletes a user and everything they created. Seeded contributors can't be deleted. */
export async function deleteUserData(userId: string) {
  await query("delete from users where id = $1 and is_seed = false", [userId]);
}
