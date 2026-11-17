import { randomBytes } from "node:crypto";

import { createServerClient } from "@supabase/ssr";
import {
  getCookies,
  getRequestHeader,
  getRequestIP,
  getRequestUrl,
  setCookie,
} from "@tanstack/react-start/server";

import type { Me } from "@/lib/api-types";

import { query } from "./db.server";
import { ActionError } from "./errors";
import { rateLimit } from "./ratelimit.server";
import { isHttps } from "./security";
import { USERNAME_RE } from "./validate";
import type * as V from "./validate";

/*
 * Real accounts via Supabase Auth (AUTH_PROVIDER=supabase). Sessions live in Supabase's own
 * cookies; every visitor is an anonymous Supabase user until they sign up. The profile row in
 * `users` is created by the database trigger in db/supabase/0001_auth_profiles.sql and shares the
 * auth user's id. The `Me` shape is the same as in local mode, so nothing else changes.
 */

function config() {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) {
    throw new Error("AUTH_PROVIDER=supabase needs SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.");
  }
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.(co|com)\/?$/i.test(url)) {
    throw new Error(
      "SUPABASE_URL must be the project's API address, https://<project-ref>.supabase.co " +
        "(Project Settings → API), not a database connection string.",
    );
  }
  return { url, key };
}

/** A Supabase client bound to this request's cookies (reads them, and writes refreshed ones). */
function client() {
  const { url, key } = config();
  const secure = isHttps(getRequestUrl().toString(), getRequestHeader("x-forwarded-proto"));
  return createServerClient(url, key, {
    cookies: {
      getAll: () => Object.entries(getCookies()).map(([name, value]) => ({ name, value })),
      setAll: (list) => {
        for (const { name, value, options } of list) {
          setCookie(name, value, { ...options, httpOnly: true, secure });
        }
      },
    },
  });
}

interface Row {
  id: string;
  username: string;
  display_name: string;
  is_guest: boolean;
  is_moderator: boolean;
  banned_at: Date | null;
}
const COLUMNS = "id, username, display_name, is_guest, is_moderator, banned_at";
const toMe = (r: Row): Me => ({
  id: r.id,
  username: r.username,
  displayName: r.display_name,
  isGuest: r.is_guest,
  isModerator: r.is_moderator,
  banned: r.banned_at !== null,
});

/**
 * The profile for an auth user. The sign-up trigger normally created it already; if it could not
 * (for example the requested username was taken in the meantime) make a guest-named one now so
 * the person is never locked out.
 */
async function profileFor(id: string, isAnonymous: boolean): Promise<Me> {
  const find = () => query<Row>(`select ${COLUMNS} from users where id = $1`, [id]);
  let row = (await find()).rows[0];
  if (!row) {
    const username = `guest-${randomBytes(3).toString("hex")}`;
    await query(
      `insert into users (id, username, display_name, is_guest) values ($1, $2, $2, $3)
       on conflict do nothing`,
      [id, username, isAnonymous],
    );
    row = (await find()).rows[0];
  }
  if (!row) throw new Error("Could not load the profile for this account");
  return toMe(row);
}

/**
 * A guest who confirmed the email link has become a permanent account in Supabase Auth. Mirror that
 * onto the profile: take the username they asked for (if still free) and stop being a guest.
 * Their posts, votes and follows already belong to the same id, so nothing moves.
 */
async function finalizeUpgrade(row: Row, claims: Record<string, unknown>): Promise<Row> {
  if (!row.is_guest || claims["is_anonymous"] !== false) return row;
  const meta = claims["user_metadata"] as { username?: unknown } | undefined;
  const wanted = typeof meta?.username === "string" ? meta.username : "";
  const name = USERNAME_RE.test(wanted) && !/^guest-/i.test(wanted) ? wanted : null;
  const r = await query<Row>(
    `update users set is_guest = false,
            username = case when $2::text is not null
                             and not exists (select 1 from users o
                                              where lower(o.username) = lower($2) and o.id <> $1)
                            then $2 else username end,
            display_name = case when $2::text is not null
                             and not exists (select 1 from users o
                                              where lower(o.username) = lower($2) and o.id <> $1)
                            then $2 else display_name end
      where id = $1 and is_guest returning ${COLUMNS}`,
    [row.id, name],
  );
  return r.rows[0] ?? row;
}

export async function currentUser(): Promise<Me | null> {
  const sb = client();
  // getClaims checks the token's signature locally, so no Auth round trip on most requests.
  const { data } = await sb.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;

  const known = await query<Row>(`select ${COLUMNS} from users where id = $1`, [claims.sub]);
  if (known.rows[0]) return toMe(await finalizeUpgrade(known.rows[0], claims));

  // A valid token but no profile: either the account was deleted while this browser stayed signed
  // in (the token outlives it), or the sign-up trigger could not create the profile. Ask Supabase
  // which; a deleted user gets their stale session cleared and starts over as a new guest.
  const { data: live, error } = await sb.auth.getUser();
  if (error || !live.user) {
    await sb.auth.signOut();
    return null;
  }
  return profileFor(claims.sub, claims["is_anonymous"] === true);
}

/** Starts an anonymous Supabase session for a new visitor. One address can't mint unlimited ones. */
export async function createGuest(): Promise<Me> {
  const ip = getRequestIP({ xForwardedFor: true }) ?? "unknown";
  await rateLimit(`ip:${ip}`, "guest");
  const { data, error } = await client().auth.signInAnonymously();
  if (error || !data.user) {
    throw new ActionError("Couldn't start a session. Please try again in a moment.", 503);
  }
  return profileFor(data.user.id, true);
}

export async function endSession() {
  await client().auth.signOut();
}

/** Creates an account and sends the confirmation email. Nothing signs in until it is confirmed. */
export async function signUp(data: ReturnType<typeof V.parseSignUp>) {
  const ip = getRequestIP({ xForwardedFor: true }) ?? "unknown";
  await rateLimit(`ip:${ip}`, "signin");
  const taken = await query("select 1 from users where lower(username) = lower($1)", [
    data.username,
  ]);
  if (taken.rows.length > 0) throw new ActionError("That username is taken.", 409);

  const { error } = await client().auth.signUp({
    email: data.email,
    password: data.password,
    options: {
      data: { username: data.username },
      emailRedirectTo: `${getRequestUrl().origin}/api/auth/callback`,
    },
  });
  if (error) {
    if (error.status === 429) {
      throw new ActionError("Too many sign-up emails right now. Try again in a while.", 429);
    }
    if (/password/i.test(error.message)) throw new ActionError(error.message, 400);
    throw new ActionError("Couldn't create the account. Check the details and try again.", 400);
  }
  // Same answer whether or not the email already had an account, so nobody can probe for emails.
  return { needsConfirmation: true as const };
}

export async function signInWithEmail(data: ReturnType<typeof V.parseLogin>) {
  const ip = getRequestIP({ xForwardedFor: true }) ?? "unknown";
  await rateLimit(`ip:${ip}`, "signin");

  let email = data.identifier;
  if (!email.includes("@")) {
    // A username: look up the account's email. An unknown name is tried against a placeholder
    // address instead, so the answer (and the time it takes) matches a wrong password and nobody
    // can use this form to find out which usernames exist.
    const found = await query<{ email: string }>(
      `select a.email from auth.users a join users u on u.id = a.id
        where lower(u.username) = lower($1) and a.email is not null`,
      [email],
    );
    email = found.rows[0]?.email ?? "unknown-user@invalid.example";
  }

  const { error } = await client().auth.signInWithPassword({ email, password: data.password });
  if (error) {
    if (/not confirmed/i.test(error.message)) {
      throw new ActionError("Confirm your email first. Check your inbox for the link.", 403);
    }
    throw new ActionError("Wrong email, username or password.", 401);
  }
}

/** Completes the confirmation link: swaps the one-time code for a session. */
export async function exchangeCode(code: string): Promise<boolean> {
  const { error } = await client().auth.exchangeCodeForSession(code);
  return !error;
}

/**
 * Turns the current anonymous visitor into a real account without losing what they did: Supabase
 * attaches the email and password to the same user id and sends a confirmation link. Until they
 * confirm, they stay a guest. The wanted username is kept in the user's metadata and applied then.
 */
export async function upgradeGuest(data: ReturnType<typeof V.parseSignUp>) {
  const ip = getRequestIP({ xForwardedFor: true }) ?? "unknown";
  await rateLimit(`ip:${ip}`, "signin");
  const taken = await query("select 1 from users where lower(username) = lower($1)", [
    data.username,
  ]);
  if (taken.rows.length > 0) throw new ActionError("That username is taken.", 409);

  const { error } = await client().auth.updateUser(
    { email: data.email, password: data.password, data: { username: data.username } },
    { emailRedirectTo: `${getRequestUrl().origin}/api/auth/callback` },
  );
  if (error) {
    if (error.status === 429) {
      throw new ActionError("Too many sign-up emails right now. Try again in a while.", 429);
    }
    if (/password/i.test(error.message)) throw new ActionError(error.message, 400);
    // An address that already has an account gets the same answer as a new one (no probing).
    if (error.code !== "email_exists" && error.code !== "identity_already_exists") {
      throw new ActionError("Couldn't create the account. Check the details and try again.", 400);
    }
  }
  return { needsConfirmation: true as const };
}

/** Emails a password-reset link. Always answers the same, whether or not the address exists. */
export async function requestPasswordReset(email: string) {
  const ip = getRequestIP({ xForwardedFor: true }) ?? "unknown";
  await rateLimit(`ip:${ip}`, "signin");
  const { error } = await client().auth.resetPasswordForEmail(email, {
    redirectTo: `${getRequestUrl().origin}/api/auth/recovery`,
  });
  if (error?.status === 429) {
    throw new ActionError("Too many emails right now. Try again in a while.", 429);
  }
}

/** Sets a new password for the person signed in through a reset link. */
export async function updatePassword(password: string) {
  const ip = getRequestIP({ xForwardedFor: true }) ?? "unknown";
  await rateLimit(`ip:${ip}`, "signin");
  const { data } = await client().auth.getClaims();
  if (!data?.claims?.sub || data.claims["is_anonymous"] === true) {
    throw new ActionError("Open the reset link from your email first.", 401);
  }
  const { error } = await client().auth.updateUser({ password });
  if (error) {
    if (/password/i.test(error.message)) throw new ActionError(error.message, 400);
    throw new ActionError("Couldn't change the password. Request a new link.", 400);
  }
}
