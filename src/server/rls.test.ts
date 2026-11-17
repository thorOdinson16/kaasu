// @vitest-environment node
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { migrate } from "../../scripts/lib/migrate.mjs";
import { dbUrl } from "./testing";

/*
 * Verifies the Supabase row-level-security policies in db/supabase against a throwaway database
 * with a stand-in for Supabase's `auth` schema. Each check runs as the `anon` or `authenticated`
 * role with a JWT subject set, exactly as PostgREST would.
 */

const base = dbUrl();
const SQL = (f: string) =>
  readFileSync(join(import.meta.dirname, "..", "..", "db", "supabase", f), "utf8");

let admin: pg.Client;
let pool: pg.Pool;
let name = "";
const ids = { alice: randomUUID(), bob: randomUUID(), mod: randomUUID(), banned: randomUUID() };

/** Runs `fn` inside a transaction as a given role/user, then rolls back. */
async function as<T>(
  who: keyof typeof ids | "anon" | "service",
  fn: (q: (sql: string, params?: unknown[]) => Promise<pg.QueryResult>) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("begin");
    if (who === "anon") await client.query("set local role anon");
    else if (who !== "service") {
      await client.query("set local role authenticated");
      await client.query("select set_config('request.jwt.claim.sub', $1, true)", [ids[who]]);
    }
    // Each statement gets a savepoint so a refused statement doesn't poison the transaction.
    return await fn(async (sql, params) => {
      await client.query("savepoint s");
      try {
        const r = await client.query(sql, params);
        await client.query("release savepoint s");
        return r;
      } catch (e) {
        await client.query("rollback to savepoint s");
        throw e;
      }
    });
  } finally {
    await client.query("rollback").catch(() => {});
    client.release();
  }
}

const denied = async (p: Promise<unknown>, code = "42501") => {
  const e = await p.then(
    () => null,
    (err: unknown) => err as { code?: string },
  );
  expect(e, "expected the database to refuse this").not.toBeNull();
  expect(e?.code).toBe(code);
};

const newPost = (author: string, id: string, extra = "") =>
  `insert into posts (id, author_id, community, flair, title, body, base_votes) values ('${id}', '${author}', 'indian-markets', 'Discussion', 'A title long enough', 'body', 1) ${extra}`;

describe.skipIf(!base)("row-level security policies", () => {
  beforeAll(async () => {
    name = `kaasu_rls_${process.pid}_${Date.now()}`;
    admin = new pg.Client({ connectionString: base! });
    await admin.connect();
    await admin.query(`create database ${name}`);
    const url = new URL(base!);
    url.pathname = `/${name}`;
    pool = new pg.Pool({ connectionString: url.toString(), max: 4 });
    // Dropping the database at teardown can terminate a connection that is still closing; that
    // is expected and must not surface as an unhandled error.
    pool.on("error", () => {});
    pool.on("connect", (client) => client.on("error", () => {}));

    const c = await pool.connect();
    try {
      await migrate(c as unknown as pg.Client);
      // A minimal stand-in for Supabase's auth schema.
      await c.query(`
        do $$ begin
          if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
          if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
        end $$;
        create schema auth;
        create table auth.users (
          id uuid primary key,
          is_anonymous boolean not null default false,
          raw_user_meta_data jsonb not null default '{}'
        );
        create function auth.uid() returns uuid language sql stable as
          $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
        grant usage on schema auth to anon, authenticated;
        grant execute on function auth.uid() to anon, authenticated;
      `);
      await c.query(SQL("0001_auth_profiles.sql"));
      await c.query(SQL("0002_rls.sql"));
      await c.query(SQL("0003_no_default_communities.sql"));
      await c.query(SQL("0004_protect_verified.sql"));
      // Sign-ups go through the trigger that creates profiles.
      for (const [k, id] of Object.entries(ids)) {
        await c.query("insert into auth.users (id, raw_user_meta_data) values ($1, $2)", [
          id,
          JSON.stringify({ username: `${k}user` }),
        ]);
      }
      await c.query("update users set is_moderator = true where id = $1", [ids.mod]);
      await c.query("update users set banned_at = now() where id = $1", [ids.banned]);
    } finally {
      c.release();
    }
  }, 60_000);

  afterAll(async () => {
    await pool?.end();
    await admin?.query(`drop database if exists ${name} with (force)`);
    await admin?.end();
  });

  it("creates a profile, with no communities joined, when someone signs up", async () => {
    await as("service", async (q) => {
      const u = await q("select username, is_guest from users where id = $1", [ids.alice]);
      expect(u.rows[0]).toEqual({ username: "aliceuser", is_guest: false });
      const m = await q("select count(*)::int as n from community_members where user_id = $1", [
        ids.alice,
      ]);
      expect(m.rows[0].n).toBe(0); // people choose what they follow
      await q("insert into auth.users (id, is_anonymous) values ($1, true)", [randomUUID()]);
      const g = await q(
        "select count(*)::int as n from users where is_guest and username like 'guest-%'",
      );
      expect(g.rows[0].n).toBeGreaterThan(0);
    });
  });

  it("lets everyone read posts and profiles but only members write", async () => {
    await as("service", (q) => q(newPost(ids.alice, "pub1")));
    await pool.query(newPost(ids.alice, "pub1")).catch(() => {}); // persist one visible post
    await as("anon", async (q) => {
      expect((await q("select count(*)::int as n from users")).rows[0].n).toBeGreaterThan(3);
      await denied(q(newPost(ids.alice, "anon1")));
    });
  });

  it("only lets you create posts as yourself, with honest starting scores", async () => {
    await as("alice", async (q) => {
      await q(newPost(ids.alice, "ok1"));
      expect((await q("select base_votes from posts where id = 'ok1'")).rows[0].base_votes).toBe(1);
    });
    await as("alice", (q) => denied(q(newPost(ids.bob, "spoof1"))));
    await as("alice", (q) =>
      denied(
        q(`insert into posts (id, author_id, community, flair, title, body, base_votes)
                values ('cheat1', '${ids.alice}', 'indian-markets', 'Discussion', 'A title long enough', 'b', 999)`),
      ),
    );
  });

  it("lets authors edit their own posts but nobody else's, and protects privileged columns", async () => {
    await pool.query(newPost(ids.alice, "edit1"));
    await as("alice", async (q) => {
      const r = await q("update posts set title = 'Edited by the author' where id = 'edit1'");
      expect(r.rowCount).toBe(1);
      await denied(q("update posts set locked = true where id = 'edit1'"));
      await denied(q("update posts set base_votes = 500 where id = 'edit1'"));
      await denied(q(`update posts set author_id = '${ids.bob}' where id = 'edit1'`));
    });
    await as("bob", async (q) => {
      const r = await q("update posts set title = 'Hijacked title here' where id = 'edit1'");
      expect(r.rowCount).toBe(0);
    });
  });

  it("hides removed posts from others, lets authors remove but never restore, and lets moderators do both", async () => {
    await pool.query(newPost(ids.alice, "rm1"));
    await as("alice", async (q) => {
      expect(
        (
          await q(
            `update posts set removed_at = now(), removed_by = '${ids.alice}' where id = 'rm1'`,
          )
        ).rowCount,
      ).toBe(1);
      expect((await q("select count(*)::int as n from posts where id = 'rm1'")).rows[0].n).toBe(1); // author still sees it
      await denied(q("update posts set removed_at = null where id = 'rm1'"));
    });
    await pool.query(
      `update posts set removed_at = now(), removed_by = '${ids.alice}' where id = 'rm1'`,
    );
    await as("bob", async (q) =>
      expect((await q("select count(*)::int as n from posts where id = 'rm1'")).rows[0].n).toBe(0),
    );
    await as("mod", async (q) => {
      expect((await q("select count(*)::int as n from posts where id = 'rm1'")).rows[0].n).toBe(1);
      expect(
        (await q("update posts set removed_at = null, removed_by = null where id = 'rm1'"))
          .rowCount,
      ).toBe(1);
      expect((await q("update posts set locked = true where id = 'rm1'")).rowCount).toBe(1);
    });
  });

  it("stops suspended accounts from writing", async () => {
    await as("banned", async (q) => {
      await denied(q(newPost(ids.banned, "ban1")));
    });
    await as("banned", async (q) => {
      await denied(
        q(`insert into post_votes (user_id, post_id, value) values ('${ids.banned}', 'edit1', 1)`),
      );
    });
  });

  it("keeps comments consistent: own authorship, locked threads, hidden under removed posts", async () => {
    await pool.query(newPost(ids.alice, "thread1"));
    await as("bob", async (q) => {
      await q(
        `insert into comments (id, post_id, author_id, body, base_votes) values ('cm1', 'thread1', '${ids.bob}', 'hello there', 1)`,
      );
      await denied(
        q(
          `insert into comments (id, post_id, author_id, body, base_votes) values ('cm2', 'thread1', '${ids.alice}', 'as alice', 1)`,
        ),
      );
    });
    await pool.query("update posts set locked = true where id = 'thread1'");
    await as("bob", (q) =>
      denied(
        q(
          `insert into comments (id, post_id, author_id, body, base_votes) values ('cm3', 'thread1', '${ids.bob}', 'locked out', 1)`,
        ),
      ),
    );
    await as("mod", (q) =>
      q(
        `insert into comments (id, post_id, author_id, body, base_votes) values ('cm4', 'thread1', '${ids.mod}', 'mods can', 1)`,
      ),
    );
    await pool.query(
      `insert into comments (id, post_id, author_id, body, base_votes) values ('cm5', 'thread1', '${ids.bob}', 'visible', 1)`,
    );
    await pool.query("update posts set removed_at = now(), removed_by = null where id = 'thread1'");
    await as("alice", async (q) => {
      // the post's author may still see her removed post and its comments
      expect(
        (await q("select count(*)::int as n from comments where post_id = 'thread1'")).rows[0].n,
      ).toBeGreaterThan(0);
    });
    await as("anon", async (q) =>
      expect(
        (await q("select count(*)::int as n from comments where post_id = 'thread1'")).rows[0].n,
      ).toBe(0),
    );
  });

  it("keeps votes, saves, drafts, follows and blocks private to their owner", async () => {
    await pool.query(newPost(ids.alice, "priv1"));
    await pool.query(`insert into post_votes values ('${ids.alice}', 'priv1', 1)`);
    await pool.query(`insert into bookmarks (user_id, post_id) values ('${ids.alice}', 'priv1')`);
    await pool.query(`insert into drafts (id, user_id, data) values ('d1', '${ids.alice}', '{}')`);
    await pool.query(`insert into user_blocks values ('${ids.alice}', '${ids.bob}', 'block')`);
    await as("bob", async (q) => {
      for (const t of ["post_votes", "bookmarks", "drafts", "user_blocks"]) {
        expect((await q(`select count(*)::int as n from ${t}`)).rows[0].n, t).toBe(0);
      }
      await denied(q(`insert into post_votes values ('${ids.alice}', 'priv1', -1)`));
      await denied(q(`insert into bookmarks (user_id, post_id) values ('${ids.alice}', 'priv1')`));
    });
    await as("alice", async (q) => {
      expect((await q("select count(*)::int as n from post_votes")).rows[0].n).toBe(1);
      expect((await q(`delete from bookmarks where post_id = 'priv1'`)).rowCount).toBe(1);
    });
  });

  it("limits profile edits to yourself and blocks self-promotion", async () => {
    await as("alice", async (q) => {
      expect(
        (await q("update users set bio = 'My new bio' where id = $1", [ids.alice])).rowCount,
      ).toBe(1);
      await denied(q("update users set is_moderator = true where id = $1", [ids.alice]));
      await denied(q("update users set verified_note = 'self-granted' where id = $1", [ids.alice]));
    });
    // a suspended user can't lift their own suspension
    await as("banned", (q) =>
      denied(q("update users set banned_at = null where id = $1", [ids.banned])),
    );
    await as("bob", async (q) => {
      expect(
        (await q("update users set bio = 'defaced' where id = $1", [ids.alice])).rowCount,
      ).toBe(0);
    });
    await as("mod", async (q) => {
      expect(
        (await q("update users set banned_at = now() where id = $1", [ids.bob])).rowCount,
      ).toBe(1);
    });
    await as("alice", (q) => denied(q("delete from users where id = $1", [ids.bob])));
  });

  it("shows notifications only to their recipient and lets nobody forge them", async () => {
    await pool.query(
      `insert into notifications (user_id, kind, text, to_kind, to_id) values ('${ids.alice}', 'system', 'Hi Alice', 'discussion', 'p1')`,
    );
    await as("alice", async (q) => {
      expect((await q("select count(*)::int as n from notifications")).rows[0].n).toBe(1);
      await denied(
        q(
          `insert into notifications (user_id, kind, text, to_kind, to_id) values ('${ids.alice}', 'system', 'forged', 'discussion', 'p1')`,
        ),
      );
    });
    await as("bob", async (q) =>
      expect((await q("select count(*)::int as n from notifications")).rows[0].n).toBe(0),
    );
  });

  it("lets anyone signed in file a report, but only moderators read or settle others'", async () => {
    await pool.query(newPost(ids.alice, "rep1"));
    await as("bob", async (q) => {
      await q(
        `insert into reports (user_id, target_id, target_kind, reason) values ('${ids.bob}', 'rep1', 'post', 'Spam')`,
      );
      await denied(
        q(
          `insert into reports (user_id, target_id, target_kind, reason) values ('${ids.alice}', 'rep1', 'post', 'forged')`,
        ),
      );
      await denied(
        q(
          `insert into reports (user_id, target_id, target_kind, reason, status) values ('${ids.bob}', 'rep1', 'post', 'x', 'actioned')`,
        ),
      );
    });
    await pool.query(
      `insert into reports (user_id, target_id, target_kind, reason) values ('${ids.bob}', 'rep1', 'post', 'Spam')`,
    );
    await as("alice", async (q) => {
      expect((await q("select count(*)::int as n from reports")).rows[0].n).toBe(0);
      expect((await q("update reports set status = 'dismissed'")).rowCount).toBe(0);
    });
    await as("mod", async (q) => {
      expect((await q("select count(*)::int as n from reports")).rows[0].n).toBeGreaterThan(0);
      expect(
        (
          await q(
            `update reports set status = 'actioned', reviewed_by = '${ids.mod}', reviewed_at = now()`,
          )
        ).rowCount,
      ).toBeGreaterThan(0);
    });
  });

  it("makes the audit log moderator-only and read-only", async () => {
    await pool.query(
      "insert into audit_log (actor_id, action, target_kind, target_id) values (null, 'x', 'post', 'p1')",
    );
    await as("alice", async (q) => {
      expect((await q("select count(*)::int as n from audit_log")).rows[0].n).toBe(0);
      await denied(
        q("insert into audit_log (action, target_kind, target_id) values ('forged', 'post', 'p1')"),
      );
    });
    await as("mod", async (q) => {
      expect((await q("select count(*)::int as n from audit_log")).rows[0].n).toBeGreaterThan(0);
      await denied(q("delete from audit_log"));
    });
    await as("anon", (q) => denied(q("select 1 from audit_log")));
  });
});
