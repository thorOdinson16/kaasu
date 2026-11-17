import { query } from "./db.server";

export type NotifyKind =
  | "reply"
  | "comment"
  | "upvote"
  | "company"
  | "research"
  | "follow"
  | "moderation"
  | "system"
  | "mention"
  | "alert";

export interface Notice {
  userId: string;
  actorId?: string | null;
  kind: NotifyKind;
  text: string;
  toKind: "discussion" | "stock" | "community" | "profile";
  toId: string;
  /** identical events with the same key notify once (e.g. vote, unvote, vote again) */
  dedupeKey?: string;
}

/**
 * Creates an in-app notification unless it's pointless: to yourself, from someone the recipient
 * blocked, or of a kind the recipient turned off (moderation notices are always delivered).
 */
export async function notify(n: Notice) {
  if (n.actorId && n.actorId === n.userId) return;
  await query(
    `insert into notifications (user_id, actor_id, kind, text, to_kind, to_id, dedupe_key)
     select $1, $2, $3, $4, $5, $6, $7
       from users u
      where u.id = $1
        and ($3 in ('moderation', 'system') or coalesce((u.notify_prefs ->> $3)::boolean, true))
        and not exists (select 1 from user_blocks b
                         where b.user_id = $1 and b.target_id = $2 and b.kind = 'block')
     on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing`,
    [n.userId, n.actorId ?? null, n.kind, n.text, n.toKind, n.toId, n.dedupeKey ?? null],
  );
}

export async function audit(
  actorId: string,
  action: string,
  targetKind: string,
  targetId: string,
  detail: Record<string, unknown> = {},
) {
  await query(
    "insert into audit_log (actor_id, action, target_kind, target_id, detail) values ($1,$2,$3,$4,$5)",
    [actorId, action, targetKind, targetId, JSON.stringify(detail)],
  );
}
