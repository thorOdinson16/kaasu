import { createHash, randomBytes } from "node:crypto";

import {
  deleteCookie,
  getCookie,
  getRequestHeader,
  getRequestIP,
  getRequestUrl,
  setCookie,
} from "@tanstack/react-start/server";

import { DEFAULT_JOINED } from "@/data/communities";
import type { Me } from "@/lib/api-types";

import { query } from "./db.server";
import { rateLimit } from "./ratelimit.server";
import { isBot, isHttps } from "./security";
import * as supabaseAuth from "./supabase-auth.server";

/** AUTH_PROVIDER=supabase uses real accounts; anything else keeps the local demo sessions. */
export const authMode = (): "local" | "supabase" =>
  process.env["AUTH_PROVIDER"] === "supabase" ? "supabase" : "local";

/*
 * Local demo sessions. Every visitor gets an anonymous guest user (like Supabase anonymous
 * sign-ins); picking a name upgrades that guest. There are NO passwords: this is for local
 * development only and is replaced by Supabase Auth.
 */

const COOKIE = "kaasu_session";
const MAX_AGE = 60 * 60 * 24 * 365;

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

interface Row {
  id: string;
  username: string;
  display_name: string;
  is_guest: boolean;
  is_moderator: boolean;
  banned_at: Date | null;
}
const toMe = (r: Row): Me => ({
  id: r.id,
  username: r.username,
  displayName: r.display_name,
  isGuest: r.is_guest,
  isModerator: r.is_moderator,
  banned: r.banned_at !== null,
});

export async function currentUser(): Promise<Me | null> {
  if (authMode() === "supabase") return supabaseAuth.currentUser();
  const token = getCookie(COOKIE);
  if (!token) return null;
  const { rows } = await query<Row>(
    `select u.id, u.username, u.display_name, u.is_guest, u.is_moderator, u.banned_at
       from sessions s join users u on u.id = s.user_id
      where s.token_hash = $1 and s.expires_at > now()`,
    [hash(token)],
  );
  return rows[0] ? toMe(rows[0]) : null;
}

export async function startSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  await query(
    `insert into sessions (token_hash, user_id, expires_at)
     values ($1, $2, now() + interval '365 days')`,
    [hash(token), userId],
  );
  const secure = isHttps(getRequestUrl().toString(), getRequestHeader("x-forwarded-proto"));
  setCookie(COOKIE, token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: MAX_AGE, secure });
}

export async function endSession() {
  if (authMode() === "supabase") return supabaseAuth.endSession();
  const token = getCookie(COOKIE);
  if (token) await query("delete from sessions where token_hash = $1", [hash(token)]);
  deleteCookie(COOKIE, { path: "/" });
}

/** One address can't mint unlimited anonymous accounts. */
async function limitGuestCreation() {
  const ip = getRequestIP({ xForwardedFor: true }) ?? "unknown";
  await rateLimit(`ip:${ip}`, "guest");
}

async function createGuest(): Promise<Me> {
  if (authMode() === "supabase") return supabaseAuth.createGuest();
  await limitGuestCreation();
  for (let attempt = 0; attempt < 5; attempt++) {
    const username = `guest-${randomBytes(3).toString("hex")}`;
    const { rows } = await query<Row>(
      `insert into users (username, display_name, is_guest) values ($1, 'Demo Guest', true)
       on conflict (lower(username)) do nothing
       returning id, username, display_name, is_guest, is_moderator, banned_at`,
      [username],
    );
    const row = rows[0];
    if (row) {
      await query(
        `insert into community_members (user_id, community)
         select $1, unnest($2::text[]) on conflict do nothing`,
        [row.id, DEFAULT_JOINED],
      );
      await startSession(row.id);
      return toMe(row);
    }
  }
  throw new Error("Could not create a guest user");
}

/** The signed-in user, or a freshly created guest with a new session cookie. */
export async function requireUser(): Promise<Me> {
  return (await currentUser()) ?? (await createGuest());
}

/** Stands in for a crawler: no row in the database, no cookie, nothing to read or write. */
export const ANONYMOUS: Me = {
  id: "00000000-0000-0000-0000-000000000000",
  username: "visitor",
  displayName: "Visitor",
  isGuest: true,
  isModerator: false,
};

/** Who is viewing a page: the session user, a fresh guest, or a read-only stand-in for bots. */
export async function viewerForPage(): Promise<Me> {
  const existing = await currentUser();
  if (existing) return existing;
  if (isBot(getRequestHeader("user-agent"))) return ANONYMOUS;
  return createGuest();
}
