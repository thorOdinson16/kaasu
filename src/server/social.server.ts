import type { Me, Profile, Settings } from "@/lib/api-types";

import { gate, type Input } from "./common.server";
import { query } from "./db.server";
import { ActionError } from "./errors";
import { audit } from "./notify.server";
import { levelFor } from "./reputation";
import type * as V from "./validate";

/* Editing your own content, blocking and muting, profiles, settings and your data. */

// ── own content ──────────────────────────────────────────────────────────────────────────
export async function editPost(me: Me, data: Input<typeof V.parseEditPost>) {
  await gate(me, "edit");
  const r = await query(
    `update posts set title = $3, body = $4, tags = $5, edited_at = now()
      where id = $1 and author_id = $2 and removed_at is null`,
    [data.id, me.id, data.title, data.body, data.tags],
  );
  if (r.rowCount === 0) throw new ActionError("You can only edit your own posts.", 403);
}

export async function editComment(me: Me, data: Input<typeof V.parseEditComment>) {
  await gate(me, "edit");
  const r = await query(
    `update comments set body = $3, edited_at = now()
      where id = $1 and author_id = $2 and removed_at is null`,
    [data.id, me.id, data.body],
  );
  if (r.rowCount === 0) throw new ActionError("You can only edit your own comments.", 403);
}

/** Authors can remove their own posts and comments; threads keep a "[removed]" placeholder. */
export async function deleteOwn(me: Me, data: Input<typeof V.parseDeleteOwn>) {
  await gate(me, "edit");
  const table = data.kind === "post" ? "posts" : "comments";
  const r = await query(
    `update ${table} set removed_at = now(), removed_by = $2
      where id = $1 and author_id = $2 and removed_at is null`,
    [data.id, me.id],
  );
  if (r.rowCount === 0) throw new ActionError(`You can only delete your own ${data.kind}s.`, 403);
}

// ── blocking and muting ──────────────────────────────────────────────────────────────────
export async function setBlock(me: Me, data: Input<typeof V.parseBlock>) {
  await gate(me, "follow");
  const found = await query<{ id: string }>(
    "select id from users where lower(username) = lower($1)",
    [data.username],
  );
  const target = found.rows[0]?.id;
  if (!target) throw new ActionError("No such user.", 404);
  if (target === me.id) throw new ActionError("You can't block yourself.", 400);
  if (data.kind === "none") {
    await query("delete from user_blocks where user_id = $1 and target_id = $2", [me.id, target]);
    return;
  }
  await query(
    `insert into user_blocks (user_id, target_id, kind) values ($1, $2, $3)
     on conflict (user_id, target_id) do update set kind = excluded.kind`,
    [me.id, target, data.kind],
  );
  // Blocking someone also removes the follow in both directions.
  if (data.kind === "block") {
    await query(
      `delete from user_follows
        where (follower_id = $1 and followed_id = $2) or (follower_id = $2 and followed_id = $1)`,
      [me.id, target],
    );
  }
}

// ── profiles and settings ────────────────────────────────────────────────────────────────
interface UserRow {
  id: string;
  username: string;
  display_name: string;
  bio: string;
  interests: string[];
  disclosures: { text: string; verified: boolean }[];
  is_seed: boolean;
  is_guest: boolean;
  has_avatar: boolean;
  created_at: Date;
  followers: number;
  following: number;
  posts: number;
  comments: number;
  verified_note: string | null;
  reputation: number;
  pred_hit: number;
  pred_miss: number;
  pred_pending: number;
}

export async function getProfile(
  me: Me,
  data: Input<typeof V.parseUserParam>,
): Promise<Profile | null> {
  const { rows } = await query<UserRow>(
    `select u.id, u.username, u.display_name, u.bio, u.interests, u.disclosures, u.is_seed,
            u.is_guest, (u.avatar is not null) as has_avatar, u.created_at,
            (select count(*) from user_follows where followed_id = u.id)::int as followers,
            (select count(*) from user_follows where follower_id = u.id)::int as following,
            (select count(*) from posts where author_id = u.id and removed_at is null)::int as posts,
            (select count(*) from comments where author_id = u.id and removed_at is null)::int as comments,
            u.verified_note,
            (greatest(coalesce((select sum(v.value) from post_votes v join posts p on p.id = v.post_id
                                 where p.author_id = u.id and v.user_id <> u.id), 0), 0)
             + greatest(coalesce((select sum(v.value) from comment_votes v join comments c on c.id = v.comment_id
                                 where c.author_id = u.id and v.user_id <> u.id), 0), 0))::int as reputation,
            (select count(*) from predictions where user_id = u.id and outcome = 'hit')::int as pred_hit,
            (select count(*) from predictions where user_id = u.id and outcome = 'miss')::int as pred_miss,
            (select count(*) from predictions where user_id = u.id and outcome = 'pending')::int as pred_pending
       from users u where lower(u.username) = lower($1)`,
    [data.username],
  );
  const u = rows[0];
  if (!u) return null;
  const rel = await query<{ kind: "block" | "mute" }>(
    "select kind from user_blocks where user_id = $1 and target_id = $2",
    [me.id, u.id],
  );
  return {
    username: u.username,
    displayName: u.display_name,
    bio: u.bio,
    interests: u.interests,
    disclosures: u.disclosures,
    joinedAt: u.created_at.getTime(),
    isSeed: u.is_seed,
    isGuest: u.is_guest,
    hasAvatar: u.has_avatar,
    followers: u.followers,
    following: u.following,
    posts: u.posts,
    comments: u.comments,
    verifiedNote: u.verified_note,
    reputation: u.reputation,
    level: levelFor(u.reputation),
    predictions: { hit: u.pred_hit, miss: u.pred_miss, pending: u.pred_pending },
    relationship: rel.rows[0]?.kind ?? "none",
  };
}

export async function getSettings(me: Me): Promise<Settings> {
  const [u, blocks] = await Promise.all([
    query<{
      display_name: string;
      bio: string;
      interests: string[];
      disclosures: { text: string; verified: boolean }[];
      has_avatar: boolean;
      notify_prefs: Record<string, boolean>;
    }>(
      `select display_name, bio, interests, disclosures, (avatar is not null) as has_avatar,
              notify_prefs from users where id = $1`,
      [me.id],
    ),
    query<{ username: string; kind: "block" | "mute" }>(
      `select t.username, b.kind from user_blocks b join users t on t.id = b.target_id
        where b.user_id = $1 order by lower(t.username)`,
      [me.id],
    ),
  ]);
  const row = u.rows[0];
  if (!row) throw new ActionError("Account not found.", 404);
  return {
    displayName: row.display_name,
    bio: row.bio,
    interests: row.interests,
    disclosures: row.disclosures,
    hasAvatar: row.has_avatar,
    notify: row.notify_prefs,
    blocked: blocks.rows,
  };
}

export async function updateProfile(me: Me, data: Input<typeof V.parseProfile>) {
  await gate(me, "edit");
  await query(
    `update users set display_name = $2, bio = $3, interests = $4, disclosures = $5 where id = $1`,
    [me.id, data.displayName, data.bio, data.interests, JSON.stringify(data.disclosures)],
  );
}

export async function setNotifyPrefs(me: Me, data: Input<typeof V.parseNotifyPrefs>) {
  await gate(me, "misc");
  await query("update users set notify_prefs = $2 where id = $1", [
    me.id,
    JSON.stringify(data.prefs),
  ]);
}

const MAX_AVATAR_BYTES = 150_000;

export async function setAvatar(me: Me, data: Input<typeof V.parseAvatar>) {
  await gate(me, "edit");
  const bytes = Buffer.from(data.base64, "base64");
  if (bytes.length === 0 || bytes.length > MAX_AVATAR_BYTES)
    throw new ActionError("Pick an image under 150 KB.", 400);
  await query("update users set avatar = $2, avatar_type = $3 where id = $1", [
    me.id,
    bytes,
    data.type,
  ]);
}

export async function clearAvatar(me: Me) {
  await gate(me, "edit");
  await query("update users set avatar = null, avatar_type = null where id = $1", [me.id]);
}

/** Public avatar bytes for the /api/avatar route. */
export async function getAvatar(username: string) {
  const { rows } = await query<{ avatar: Buffer; avatar_type: string }>(
    "select avatar, avatar_type from users where lower(username) = lower($1) and avatar is not null",
    [username],
  );
  return rows[0] ? { data: rows[0].avatar, type: rows[0].avatar_type } : null;
}

/** Everything we hold about the user, as JSON text (for the "download my data" button). */
export async function exportMyData(me: Me): Promise<string> {
  const q = async (sql: string) => (await query(sql, [me.id])).rows;
  const data = {
    exportedAt: new Date().toISOString(),
    account: (
      await query(
        `select username, display_name, bio, interests, disclosures, notify_prefs, created_at,
                is_guest from users where id = $1`,
        [me.id],
      )
    ).rows[0],
    posts: await q("select * from posts where author_id = $1 order by created_at"),
    comments: await q("select * from comments where author_id = $1 order by created_at"),
    postVotes: await q("select post_id, value from post_votes where user_id = $1"),
    commentVotes: await q("select comment_id, value from comment_votes where user_id = $1"),
    bookmarks: await q("select post_id, created_at from bookmarks where user_id = $1"),
    communities: await q("select community from community_members where user_id = $1"),
    companyFollows: await q("select symbol from company_follows where user_id = $1"),
    drafts: await q("select id, saved_at, data from drafts where user_id = $1"),
    reportsFiled: await q(
      "select target_kind, target_id, reason, status, created_at from reports where user_id = $1",
    ),
    notifications: await q(
      "select kind, text, to_kind, to_id, created_at from notifications where user_id = $1",
    ),
    blocks: await q(
      `select t.username, b.kind from user_blocks b join users t on t.id = b.target_id
        where b.user_id = $1`,
    ),
  };
  await audit(me.id, "account.export", "user", me.username);
  return JSON.stringify(data, null, 2);
}

// ── pinned comment ───────────────────────────────────────────────────────────────────────
/** The post's author or a moderator pins one comment (or clears the pin with commentId null). */
export async function pinComment(me: Me, data: { postId: string; commentId: string | null }) {
  await gate(me, "edit");
  const post = await query<{ author_id: string }>(
    "select author_id from posts where id = $1 and removed_at is null",
    [data.postId],
  );
  const author = post.rows[0]?.author_id;
  if (!author) throw new ActionError("That post no longer exists.", 404);
  if (author !== me.id && !me.isModerator)
    throw new ActionError("Only the post's author or a moderator can pin a comment.", 403);
  if (data.commentId) {
    const c = await query(
      "select 1 from comments where id = $1 and post_id = $2 and removed_at is null",
      [data.commentId, data.postId],
    );
    if (c.rowCount === 0) throw new ActionError("That comment isn't in this discussion.", 404);
  }
  await query("update posts set pinned_comment_id = $2 where id = $1", [
    data.postId,
    data.commentId,
  ]);
}
