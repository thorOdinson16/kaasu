import type { Me } from "@/lib/api-types";
import { companyBySymbol } from "@/data/companies";

import { gate, type Input } from "./common.server";
import { query } from "./db.server";
import { ActionError } from "./errors";
import { extractMentions, extractTickers } from "./mentions";
import { notify } from "./notify.server";
import { savePrediction } from "./predictions.server";
import type * as V from "./validate";

export { gate };
export {
  bootstrap,
  getComments,
  getUserComments,
  morePosts,
  postMeta,
  search,
} from "./content.server";

/*
 * Business logic, independent of HTTP and cookies: every function takes the acting user.
 * `src/lib/api.functions.ts` wraps these as server functions; tests call them directly.
 */

const clip = (s: string, n = 60) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

// ── votes, saves, follows, joins ─────────────────────────────────────────────────────────
export async function castVote(me: Me, data: Input<typeof V.parseVote>) {
  await gate(me, "vote");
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
    if (data.dir === 1) await notifyUpvote(me, data.kind, data.id);
  } catch (e) {
    if ((e as { code?: string }).code === "23503")
      throw new ActionError("That no longer exists.", 404);
    throw e;
  }
}

async function notifyUpvote(me: Me, kind: "post" | "comment", id: string) {
  const r =
    kind === "post"
      ? await query<{ author_id: string; post_id: string; label: string }>(
          "select author_id, id as post_id, title as label from posts where id = $1",
          [id],
        )
      : await query<{ author_id: string; post_id: string; label: string }>(
          "select author_id, post_id, body as label from comments where id = $1",
          [id],
        );
  const row = r.rows[0];
  if (!row) return;
  await notify({
    userId: row.author_id,
    actorId: me.id,
    kind: "upvote",
    text: `${me.username} upvoted your ${kind}: “${clip(row.label)}”`,
    toKind: "discussion",
    toId: row.post_id,
    dedupeKey: `upvote:${kind}:${id}:${me.id}`,
  });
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
  await gate(me, "misc");
  try {
    await toggleRow("bookmarks", "user_id", "post_id", me.id, data.id);
  } catch (e) {
    if ((e as { code?: string }).code === "23503")
      throw new ActionError("That post no longer exists.", 404);
    throw e;
  }
}

export async function toggleJoin(me: Me, data: Input<typeof V.parseJoin>) {
  await gate(me, "follow");
  await toggleRow("community_members", "user_id", "community", me.id, data.slug);
}

export async function toggleFollowCompany(me: Me, data: Input<typeof V.parseFollowCompany>) {
  await gate(me, "follow");
  await toggleRow("company_follows", "user_id", "symbol", me.id, data.symbol);
}

export async function toggleFollowUser(me: Me, data: Input<typeof V.parseUsername>) {
  await gate(me, "follow");
  const target = await query<{ id: string }>(
    "select id from users where lower(username) = lower($1)",
    [data.username],
  );
  const id = target.rows[0]?.id;
  if (!id || id === me.id) return;
  const wasFollowing = await query(
    "select 1 from user_follows where follower_id = $1 and followed_id = $2",
    [me.id, id],
  );
  await toggleRow("user_follows", "follower_id", "followed_id", me.id, id);
  if (wasFollowing.rowCount === 0) {
    await notify({
      userId: id,
      actorId: me.id,
      kind: "follow",
      text: `${me.username} started following you`,
      toKind: "profile",
      toId: me.username,
      dedupeKey: `follow:${me.id}`,
    });
  }
}

export async function hidePost(me: Me, data: Input<typeof V.parseId>) {
  await gate(me, "misc");
  await query(
    `insert into hidden_posts (user_id, post_id) select $1, id from posts where id = $2
     on conflict do nothing`,
    [me.id, data.id],
  );
}

// ── posts and comments ───────────────────────────────────────────────────────────────────
export async function createPost(me: Me, input: Input<typeof V.parseCreatePost>) {
  await gate(me, "post");
  // $TICKER written in the text also tags the company, so the post shows up in its discussion.
  const companies = [
    ...new Set([...input.companies, ...extractTickers(`${input.title}\n${input.body}`)]),
  ].slice(0, 10);
  const data = { ...input, companies };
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
  if (data.prediction) await savePrediction(data.id, me.id, data.prediction);
  await notifyFollowers(me, data);
  await notifyMentions(me, `${data.title}\n${data.body}`, data.id, `post:${data.id}`, data.title);
}

/** Tell each @mentioned person (once per post or comment). */
async function notifyMentions(me: Me, text: string, postId: string, key: string, title: string) {
  const names = extractMentions(text);
  if (names.length === 0) return;
  const { rows } = await query<{ id: string }>(
    "select id from users where lower(username) = any($1) and not is_guest",
    [names.map((n) => n.toLowerCase())],
  );
  for (const r of rows) {
    await notify({
      userId: r.id,
      actorId: me.id,
      kind: "mention",
      text: `${me.username} mentioned you in “${clip(title)}”`,
      toKind: "discussion",
      toId: postId,
      dedupeKey: `mention:${key}`,
    });
  }
}

/** Tell followers of the tagged companies (and of the author, for research) about a new post. */
async function notifyFollowers(me: Me, post: Input<typeof V.parseCreatePost>) {
  const isResearch = !!post.research || post.flair === "Analysis";
  const names = post.companies.map((s) => companyBySymbol(s)?.name ?? s);
  const { rows } = await query<{ user_id: string; via: "company" | "author" }>(
    `select f.user_id, 'company' as via from company_follows f where f.symbol = any($1)
     union
     select f.follower_id, 'author' from user_follows f where f.followed_id = $2 and $3`,
    [post.companies, me.id, isResearch],
  );
  const seen = new Set<string>();
  for (const r of rows) {
    if (seen.has(r.user_id)) continue;
    seen.add(r.user_id);
    await notify({
      userId: r.user_id,
      actorId: me.id,
      kind: r.via === "company" ? "company" : "research",
      text:
        r.via === "company"
          ? `New discussion on ${names.join(", ")}: “${clip(post.title)}”`
          : `${me.username} published research: “${clip(post.title)}”`,
      toKind: "discussion",
      toId: post.id,
      dedupeKey: `post:${post.id}`,
    });
  }
}

export async function createComment(me: Me, data: Input<typeof V.parseCreateComment>) {
  await gate(me, "comment");
  const post = await query<{ locked: boolean; removed_at: Date | null }>(
    "select locked, removed_at from posts where id = $1",
    [data.postId],
  );
  const target = post.rows[0];
  if (!target || target.removed_at) throw new ActionError("That post no longer exists.", 404);
  if (target.locked && !me.isModerator) throw new ActionError("This discussion is locked.", 403);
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
  await notifyComment(me, data);
  const t = await query<{ title: string }>("select title from posts where id = $1", [data.postId]);
  await notifyMentions(me, data.body, data.postId, `comment:${data.id}`, t.rows[0]?.title ?? "");
}

async function notifyComment(me: Me, c: Input<typeof V.parseCreateComment>) {
  const post = await query<{ author_id: string; title: string }>(
    "select author_id, title from posts where id = $1",
    [c.postId],
  );
  const parent = c.parentId
    ? await query<{ author_id: string }>("select author_id from comments where id = $1", [
        c.parentId,
      ])
    : null;
  const title = post.rows[0]?.title ?? "";
  const parentAuthor = parent?.rows[0]?.author_id;
  if (parentAuthor) {
    await notify({
      userId: parentAuthor,
      actorId: me.id,
      kind: "reply",
      text: `${me.username} replied to your comment in “${clip(title)}”`,
      toKind: "discussion",
      toId: c.postId,
      dedupeKey: `reply:${c.id}`,
    });
  }
  const postAuthor = post.rows[0]?.author_id;
  if (postAuthor && postAuthor !== parentAuthor) {
    await notify({
      userId: postAuthor,
      actorId: me.id,
      kind: "comment",
      text: `${me.username} commented on “${clip(title)}”`,
      toKind: "discussion",
      toId: c.postId,
      dedupeKey: `comment:${c.id}`,
    });
  }
}

// ── drafts, notifications, reports, waitlist ─────────────────────────────────────────────
export async function upsertDraft(me: Me, data: Input<typeof V.parseDraft>) {
  await gate(me, "misc");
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
  await gate(me, "report");
  const found = await query<{ kind: "post" | "comment" }>(
    `select 'post' as kind from posts where id = $1
     union all select 'comment' from comments where id = $1 limit 1`,
    [data.targetId],
  );
  const kind = found.rows[0]?.kind;
  if (!kind) throw new ActionError("That content no longer exists.", 404);
  // One open report per person per item.
  await query(
    `insert into reports (user_id, target_id, target_kind, reason)
     select $1, $2, $3, $4
      where not exists (select 1 from reports
                         where user_id = $1 and target_id = $2 and status = 'open')`,
    [me.id, data.targetId, kind, data.reason],
  );
}

export async function joinPlanWaitlist(me: Me, data: Input<typeof V.parseWaitlist>) {
  await gate(me, "misc");
  await query("insert into waitlist (user_id, plan) values ($1, $2) on conflict do nothing", [
    me.id,
    data.plan,
  ]);
}

// ── demo identity (local mode only; Supabase mode uses real accounts) ──────────────────────
export type SignInOutcome =
  { kind: "renamed" } | { kind: "same" } | { kind: "switch"; userId: string };

export async function signIn(me: Me, data: Input<typeof V.parseSignIn>): Promise<SignInOutcome> {
  await gate(me, "signin");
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

// ── sentiment ────────────────────────────────────────────────────────────────────────────
export type Sentiment = { bull: number; bear: number; mine: "bull" | "bear" | null };

export async function getSentiment(viewerId: string | null, symbol: string): Promise<Sentiment> {
  const { rows } = await query<{ side: "bull" | "bear"; n: string; mine: boolean }>(
    `select side, count(*) as n, coalesce(bool_or(user_id = $2), false) as mine
       from sentiment_votes where symbol = $1 group by side`,
    [symbol, viewerId],
  );
  const count = (side: string) => Number(rows.find((r) => r.side === side)?.n ?? 0);
  const mine = rows.find((r) => r.mine)?.side ?? null;
  return { bull: count("bull"), bear: count("bear"), mine };
}

/** Vote bull or bear on a company; the same side again clears the vote. */
export async function setSentiment(
  me: Me,
  data: { symbol: string; side: "bull" | "bear" },
): Promise<Sentiment> {
  await gate(me, "vote");
  const cur = await query<{ side: string }>(
    "select side from sentiment_votes where user_id = $1 and symbol = $2",
    [me.id, data.symbol],
  );
  if (cur.rows[0]?.side === data.side) {
    await query("delete from sentiment_votes where user_id = $1 and symbol = $2", [
      me.id,
      data.symbol,
    ]);
  } else {
    await query(
      `insert into sentiment_votes (user_id, symbol, side) values ($1, $2, $3)
       on conflict (user_id, symbol) do update set side = excluded.side, updated_at = now()`,
      [me.id, data.symbol, data.side],
    );
  }
  return getSentiment(me.id, data.symbol);
}
