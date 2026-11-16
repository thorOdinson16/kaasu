import type { AuditEntry, Me, QueueItem } from "@/lib/api-types";

import { gate, type Input } from "./common.server";
import { query } from "./db.server";
import { ActionError } from "./errors";
import { audit, notify } from "./notify.server";
import type * as V from "./validate";

/* Moderator tools: the report queue, remove/restore/lock, suspensions and the audit log. */

export function requireModerator(me: Me) {
  if (!me.isModerator) throw new ActionError("Moderators only.", 403);
}

const excerpt = (s: string) => (s.length > 280 ? `${s.slice(0, 277)}…` : s);

export async function listQueue(me: Me): Promise<QueueItem[]> {
  requireModerator(me);
  const { rows } = await query<{
    target_kind: "post" | "comment";
    target_id: string;
    reports: number;
    reasons: string[];
    first_at: Date;
    title: string | null;
    body: string | null;
    author: string | null;
    post_id: string | null;
    removed: boolean | null;
    locked: boolean | null;
  }>(
    `select g.target_kind, g.target_id, g.reports, g.reasons, g.first_at,
            p.title, coalesce(p.body, c.body) as body,
            coalesce(pu.username, cu.username) as author,
            coalesce(p.id, c.post_id) as post_id,
            (coalesce(p.removed_at, c.removed_at) is not null) as removed,
            p.locked
       from (select target_kind, target_id, count(*)::int as reports,
                    array_agg(distinct reason) as reasons, min(created_at) as first_at
               from reports where status = 'open' group by target_kind, target_id) g
       left join posts p on g.target_kind = 'post' and p.id = g.target_id
       left join users pu on pu.id = p.author_id
       left join comments c on g.target_kind = 'comment' and c.id = g.target_id
       left join users cu on cu.id = c.author_id
      order by g.reports desc, g.first_at`,
  );
  return rows.map((r) => ({
    kind: r.target_kind,
    id: r.target_id,
    postId: r.post_id ?? "",
    author: r.author ?? "(deleted)",
    title: r.title,
    excerpt: excerpt(r.body ?? ""),
    reports: r.reports,
    reasons: r.reasons,
    firstReportedAt: r.first_at.getTime(),
    removed: !!r.removed,
    locked: !!r.locked,
  }));
}

/** Applies a moderator action to a post or comment and settles its open reports. */
export async function moderate(me: Me, data: Input<typeof V.parseModerate>) {
  requireModerator(me);
  await gate(me, "misc");
  const table = data.kind === "post" ? "posts" : "comments";
  const owner = await query<{ author_id: string; post_id: string }>(
    `select author_id, ${data.kind === "post" ? "id" : "post_id"} as post_id from ${table} where id = $1`,
    [data.id],
  );
  const row = owner.rows[0];
  if (!row) throw new ActionError("That content no longer exists.", 404);

  switch (data.action) {
    case "remove":
      await query(
        `update ${table} set removed_at = now(), removed_by = $2 where id = $1 and removed_at is null`,
        [data.id, me.id],
      );
      await query(
        `update reports set status = 'actioned', reviewed_by = $2, reviewed_at = now(), note = $3
          where target_id = $1 and status = 'open'`,
        [data.id, me.id, data.note],
      );
      await notify({
        userId: row.author_id,
        kind: "moderation",
        text: `A moderator removed your ${data.kind}.`,
        toKind: "discussion",
        toId: row.post_id,
      });
      break;
    case "restore":
      await query(`update ${table} set removed_at = null, removed_by = null where id = $1`, [
        data.id,
      ]);
      break;
    case "lock":
    case "unlock":
      await query("update posts set locked = $2 where id = $1", [data.id, data.action === "lock"]);
      break;
    case "dismiss":
      await query(
        `update reports set status = 'dismissed', reviewed_by = $2, reviewed_at = now(), note = $3
          where target_id = $1 and status = 'open'`,
        [data.id, me.id, data.note],
      );
      break;
  }
  await audit(me.id, `${data.kind}.${data.action}`, data.kind, data.id, { note: data.note });
}

/** Suspends or restores an account. Suspended users can read but not write. */
export async function setBan(me: Me, data: Input<typeof V.parseBan>) {
  requireModerator(me);
  const found = await query<{ id: string; is_seed: boolean; is_moderator: boolean }>(
    "select id, is_seed, is_moderator from users where lower(username) = lower($1)",
    [data.username],
  );
  const target = found.rows[0];
  if (!target) throw new ActionError("No such user.", 404);
  if (target.id === me.id) throw new ActionError("You can't suspend yourself.", 400);
  if (target.is_seed || target.is_moderator)
    throw new ActionError("That account can't be suspended.", 403);
  await query("update users set banned_at = case when $2 then now() else null end where id = $1", [
    target.id,
    data.banned,
  ]);
  await audit(me.id, data.banned ? "user.ban" : "user.unban", "user", data.username);
}

export async function listAudit(me: Me): Promise<AuditEntry[]> {
  requireModerator(me);
  const { rows } = await query<{
    id: string;
    actor: string | null;
    action: string;
    target_kind: string;
    target_id: string;
    detail: Record<string, string | number | boolean | null>;
    created_at: Date;
  }>(
    `select a.id, u.username as actor, a.action, a.target_kind, a.target_id, a.detail, a.created_at
       from audit_log a left join users u on u.id = a.actor_id
      order by a.id desc limit 50`,
  );
  return rows.map((r) => ({
    id: Number(r.id),
    actor: r.actor,
    action: r.action,
    targetKind: r.target_kind,
    targetId: r.target_id,
    detail: r.detail,
    createdAt: r.created_at.getTime(),
  }));
}
