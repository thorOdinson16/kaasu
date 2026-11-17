import type { Bootstrap, Draft, Me, MorePosts, MyState, SearchResults } from "@/lib/api-types";
import { SEED_NOW } from "@/lib/time";
import type { Comment, DemoNotification, Flair, Post, Prediction, ResearchBody } from "@/lib/types";

import { query } from "./db.server";
import type * as V from "./validate";
import type { Input } from "./common.server";

/* Read paths: the bootstrap snapshot, lazy comment threads, older posts and search. */

const WINDOW_LATEST = 100;
const WINDOW_HOT = 100;
const PAGE = 50;

// ── rows and mappers ─────────────────────────────────────────────────────────────────────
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
  locked: boolean;
  edited_at: Date | null;
  pinned_comment_id: string | null;
  verified_note: string | null;
  prediction: Prediction | null;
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
  removed: boolean;
  hidden_by_me: boolean;
  verified_note: string | null;
  edited_at: Date | null;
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
  ...(r.locked ? { locked: true } : {}),
  ...(r.pinned_comment_id ? { pinnedCommentId: r.pinned_comment_id } : {}),
  ...(r.prediction ? { prediction: r.prediction } : {}),
  ...(r.verified_note ? { verified: r.verified_note } : {}),
  ...(r.edited_at ? { editedAt: r.edited_at.getTime() } : {}),
  ...(r.is_seed ? {} : { local: true }),
});

export const toComment = (r: CommentRow): Comment => ({
  id: r.id,
  postId: r.post_id,
  parentId: r.parent_id,
  author: r.author,
  body: r.hidden_by_me
    ? "[hidden: you blocked or muted this user]"
    : r.removed
      ? "[removed]"
      : r.body,
  votes: r.votes,
  createdAt: r.created_at.getTime(),
  ...(r.removed || r.hidden_by_me ? { removed: true } : {}),
  ...(r.edited_at ? { editedAt: r.edited_at.getTime() } : {}),
  ...(r.verified_note ? { verified: r.verified_note } : {}),
  ...(r.is_seed ? {} : { local: true }),
});

// ── shared SQL ───────────────────────────────────────────────────────────────────────────
// $1 is always the viewer's id. Scores exclude the viewer's own vote; the client adds it.
const POST_COLUMNS = `
  p.id, u.username as author, u.is_seed, p.community, p.flair, p.title, p.body, p.tags,
  p.companies, p.instruments, p.news_id, p.research, p.image, p.link, p.created_at, p.locked,
  p.edited_at, p.pinned_comment_id, u.verified_note,
  (select json_build_object('symbol', pr.symbol, 'direction', pr.direction, 'target', pr.target::float8,
     'dueDate', pr.due_date::text, 'priceAtCall', pr.price_at_call::float8,
     'outcome', pr.outcome, 'resolvedPrice', pr.resolved_price::float8)
     from predictions pr where pr.post_id = p.id) as prediction,
  (p.base_votes + coalesce((select sum(value) from post_votes v
     where v.post_id = p.id and v.user_id <> $1), 0))::int as votes,
  (p.base_saves + (select count(*) from bookmarks b
     where b.post_id = p.id and b.user_id <> $1))::int as saves`;

/** What the viewer is allowed to see: not removed, not hidden by them, not from blocked users. */
const VISIBLE = `
  p.removed_at is null
  and p.id not in (select post_id from hidden_posts where user_id = $1)
  and p.author_id not in (select target_id from user_blocks where user_id = $1)`;

export function postsFrom(sql: string, params: unknown[]) {
  return query<PostRow>(sql, params).then((r) => r.rows.map(toPost));
}

// ── bootstrap ────────────────────────────────────────────────────────────────────────────
interface NotificationRow {
  id: string;
  kind: DemoNotification["kind"];
  text: string;
  to_kind: DemoNotification["to"]["kind"];
  to_id: string;
  created_at: Date;
}

export async function bootstrap(me: Me): Promise<Bootstrap> {
  // The window: newest posts + the hottest (SQL-ranked) + everything I saved or wrote.
  // Seeded posts age against the fixed seed clock, real posts against now().
  const windowIds = `
    select id from (select id from posts where removed_at is null
                    order by created_at desc limit ${WINDOW_LATEST}) latest
    union
    select id from (select p2.id
                      from posts p2 join users u2 on u2.id = p2.author_id
                     where p2.removed_at is null
                     order by greatest(p2.base_votes + coalesce((select sum(value) from post_votes v
                                where v.post_id = p2.id), 0), 1)
                              / power(greatest(extract(epoch from (
                                  case when u2.is_seed then $2::timestamptz else now() end
                                  - p2.created_at)) / 3600, 0) + 2, 0.8) desc
                     limit ${WINDOW_HOT}) hot
    union select post_id from bookmarks where user_id = $1
    union select id from posts where author_id = $1 and removed_at is null`;

  const [posts, total, pv, cv, bm, jm, fc, fu, dr, nr, hd, wl, bl, notes] = await Promise.all([
    postsFrom(
      `select ${POST_COLUMNS}
         from posts p join users u on u.id = p.author_id
        where ${VISIBLE} and p.id in (${windowIds})
        order by p.created_at desc`,
      [me.id, new Date(SEED_NOW).toISOString()],
    ),
    query<{ n: number }>("select count(*)::int as n from posts where removed_at is null"),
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
    query<{ username: string; kind: "block" | "mute" }>(
      `select u.username, b.kind from user_blocks b join users u on u.id = b.target_id
        where b.user_id = $1`,
      [me.id],
    ),
    query<NotificationRow>(
      `select id::text, kind, text, to_kind, to_id, created_at from notifications
        where user_id = $1 order by created_at desc limit 50`,
      [me.id],
    ),
  ]);

  const counts = await query<{ post_id: string; n: number }>(
    "select post_id, count(*)::int as n from comments where post_id = any($1) group by post_id",
    [posts.map((p) => p.id)],
  );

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
    blocked: Object.fromEntries(bl.rows.map((r) => [r.username, r.kind])),
  };

  return {
    me,
    mine,
    now: Date.now(),
    posts,
    hasMorePosts: (total.rows[0]?.n ?? 0) > posts.length,
    commentCounts: Object.fromEntries(counts.rows.map((r) => [r.post_id, r.n])),
    notifications: notes.rows.map((r) => ({
      id: r.id,
      kind: r.kind,
      text: r.text,
      createdAt: r.created_at.getTime(),
      to: { kind: r.to_kind, id: r.to_id },
    })),
  };
}

// ── lazy reads ───────────────────────────────────────────────────────────────────────────
const COMMENT_SELECT = `
  select c.id, c.post_id, c.parent_id, u.username as author, u.is_seed, u.verified_note, c.body, c.created_at,
         (c.removed_at is not null) as removed, c.edited_at,
         exists (select 1 from user_blocks b
                  where b.user_id = $1 and b.target_id = c.author_id) as hidden_by_me,
         (c.base_votes + coalesce((select sum(value) from comment_votes v
            where v.comment_id = c.id and v.user_id <> $1), 0))::int as votes
    from comments c join users u on u.id = c.author_id`;

/** A discussion's comment thread, fetched when it's opened. */
export async function getComments(me: Me, data: Input<typeof V.parsePostId>): Promise<Comment[]> {
  const { rows } = await query<CommentRow>(
    `${COMMENT_SELECT}
      where c.post_id = $2
        and exists (select 1 from posts p where p.id = c.post_id and p.removed_at is null)
      order by c.created_at`,
    [me.id, data.postId],
  );
  return rows.map(toComment);
}

/** A person's recent comments (profile and activity pages). */
export async function getUserComments(
  me: Me,
  data: Input<typeof V.parseUserParam>,
): Promise<Comment[]> {
  const { rows } = await query<CommentRow>(
    `${COMMENT_SELECT}
      where lower(u.username) = lower($2) and c.removed_at is null
        and exists (select 1 from posts p where p.id = c.post_id and p.removed_at is null)
      order by c.created_at desc limit 50`,
    [me.id, data.username],
  );
  return rows.map(toComment);
}

/** Posts older than `before`, optionally for one community, company, instrument or author. */
export async function morePosts(me: Me, data: Input<typeof V.parseMorePosts>): Promise<MorePosts> {
  const params: unknown[] = [me.id, new Date(data.before).toISOString()];
  let where = `${VISIBLE} and p.created_at < $2`;
  if (data.community) where += ` and p.community = $${params.push(data.community)}`;
  if (data.company) where += ` and $${params.push(data.company)} = any(p.companies)`;
  if (data.instrument) where += ` and $${params.push(data.instrument)} = any(p.instruments)`;
  if (data.author) where += ` and lower(u.username) = lower($${params.push(data.author)})`;
  const rows = await postsFrom(
    `select ${POST_COLUMNS} from posts p join users u on u.id = p.author_id
      where ${where} order by p.created_at desc limit ${PAGE + 1}`,
    params,
  );
  return { posts: rows.slice(0, PAGE), hasMore: rows.length > PAGE };
}

// ── search ───────────────────────────────────────────────────────────────────────────────
/** Turns free text into a safe prefix tsquery: "gold pri" -> "gold:* & pri:*". */
export function toTsQuery(q: string): string | null {
  const words = (q.toLowerCase().match(/[a-z0-9]+/g) ?? []).slice(0, 6);
  return words.length ? words.map((w) => `${w}:*`).join(" & ") : null;
}

export async function search(
  me: Me,
  data: Input<typeof V.parseSearchQuery>,
): Promise<SearchResults> {
  const tsq = toTsQuery(data.q);
  const like = `${data.q.replace(/[\\%_]/g, "\\$&").toLowerCase()}%`;
  const [posts, users] = await Promise.all([
    tsq
      ? postsFrom(
          `select ${POST_COLUMNS} from posts p join users u on u.id = p.author_id
            where ${VISIBLE} and p.search @@ to_tsquery('english', $2)
            order by ts_rank(p.search, to_tsquery('english', $2)) desc, p.created_at desc
            limit 30`,
          [me.id, tsq],
        )
      : Promise.resolve([] as Post[]),
    query<{ username: string; display_name: string; is_seed: boolean }>(
      `select username, display_name, is_seed from users
        where not is_guest and lower(username) like $1
          and id not in (select target_id from user_blocks where user_id = $2)
        order by lower(username) limit 8`,
      [like, me.id],
    ),
  ]);
  return {
    posts,
    users: users.rows.map((r) => ({
      username: r.username,
      displayName: r.display_name,
      isSeed: r.is_seed,
    })),
  };
}

export interface PostMeta {
  title: string;
  description: string;
  author: string;
  community: string;
  createdAt: number;
  editedAt: number | null;
}

/** Public, session-free summary of a live (not removed) discussion, or null. */
export async function postMeta(data: Input<typeof V.parseId>): Promise<PostMeta | null> {
  const { rows } = await query<{
    title: string;
    body: string;
    username: string;
    community: string;
    created_at: Date;
    edited_at: Date | null;
  }>(
    `select p.title, p.body, u.username, p.community, p.created_at, p.edited_at
       from posts p join users u on u.id = p.author_id
      where p.id = $1 and p.removed_at is null`,
    [data.id],
  );
  const r = rows[0];
  if (!r) return null;
  const plain = r.body
    .replace(/\*\*|`|^>\s?|^- /gm, "")
    .replace(/\s+/g, " ")
    .trim();
  return {
    title: r.title,
    description: plain.length > 157 ? `${plain.slice(0, 156)}…` : plain,
    author: r.username,
    community: r.community,
    createdAt: r.created_at.getTime(),
    editedAt: r.edited_at ? r.edited_at.getTime() : null,
  };
}
