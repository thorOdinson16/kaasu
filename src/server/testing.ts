import { randomBytes } from "node:crypto";
import { inject } from "vitest";

import type { Me } from "@/lib/api-types";

/** Shared helpers for database-backed tests. Import only from *.test.ts files. */

export const dbUrl = (): string | null => inject("dbUrl");

/** Points the app's pool at the throwaway test database. Call before any query runs. */
export function connectTestDatabase(): boolean {
  const url = dbUrl();
  if (!url) return false;
  process.env["DATABASE_URL"] = url;
  return true;
}

let n = 0;
export const uniq = (p: string) =>
  `${p}${Date.now().toString(36)}${(n++).toString(36)}${randomBytes(2).toString("hex")}`;

/** Inserts a non-seed user (aged three days, so new-account limits do not apply unless `fresh`). */
export async function makeUser(
  opts: { moderator?: boolean; guest?: boolean; fresh?: boolean } = {},
): Promise<Me> {
  const { query } = await import("./db.server");
  const username = uniq("t").slice(0, 20);
  const r = await query<{ id: string }>(
    `insert into users (username, display_name, is_guest, created_at)
     values ($1, $1, $2, case when $3 then now() else now() - interval '3 days' end) returning id`,
    [username, opts.guest ?? false, opts.fresh ?? false],
  );
  const id = r.rows[0]!.id;
  if (opts.moderator) await query("update users set is_moderator = true where id = $1", [id]);
  return {
    id,
    username,
    displayName: username,
    isGuest: opts.guest ?? false,
    isModerator: opts.moderator ?? false,
  };
}
