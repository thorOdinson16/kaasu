// Applies the schema to a Supabase project: db/migrations/*, then db/supabase/*.sql, once each.
// Usage: npm run db:supabase   (reads SUPABASE_DB_URL from .env.local; never touches DATABASE_URL)
//        npm run db:supabase -- --check   (read-only: reports what is applied and any unprotected table)
//
// Safe to re-run. Never drops anything, and refuses any host that is not Supabase.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import pg from "pg";

import { migrate } from "./lib/migrate.mjs";

const url = process.env.SUPABASE_DB_URL;
if (!url) throw new Error("SUPABASE_DB_URL is not set (see db/supabase/README.md).");
const host = new URL(url).hostname;
if (!/\.supabase\.(co|com)$/.test(host))
  throw new Error("Refusing: SUPABASE_DB_URL is not a Supabase host.");
const checkOnly = process.argv.includes("--check");

const DIR = join(import.meta.dirname, "..", "db", "supabase");
const files = readdirSync(DIR)
  .filter((f) => f.endsWith(".sql"))
  .sort();

const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await client.connect();
try {
  if (!checkOnly) {
    await migrate(client, (...a) => console.log(...a));
    // Supabase exposes the public schema over its API: lock the bookkeeping table (no policies = no access).
    await client.query("alter table schema_migrations enable row level security");
    const done = new Set(
      (await client.query("select name from schema_migrations")).rows.map((r) => r.name),
    );
    for (const file of files) {
      const name = `supabase/${file}`;
      if (done.has(name)) continue;
      await client.query("begin");
      try {
        await client.query(readFileSync(join(DIR, file), "utf8"));
        await client.query("insert into schema_migrations (name) values ($1)", [name]);
        await client.query("commit");
        console.log("Applied", name);
      } catch (e) {
        await client.query("rollback");
        throw e;
      }
    }
  }

  const hasLedger = (await client.query("select to_regclass('public.schema_migrations') as t"))
    .rows[0].t;
  const applied = hasLedger
    ? (await client.query("select name from schema_migrations order by name")).rows.map(
        (r) => r.name,
      )
    : [];
  const tables = (
    await client.query("select count(*)::int n from pg_tables where schemaname = 'public'")
  ).rows[0].n;
  const noRls = (
    await client.query(
      "select tablename from pg_tables where schemaname = 'public' and not rowsecurity order by 1",
    )
  ).rows.map((r) => r.tablename);
  const policies = (
    await client.query("select count(*)::int n from pg_policies where schemaname = 'public'")
  ).rows[0].n;
  console.log("Applied migrations:", applied.join(", ") || "(none)");
  console.log(`Tables in public: ${tables} | policies: ${policies}`);
  console.log("Tables WITHOUT row-level security:", noRls.length ? noRls.join(", ") : "none");
  if (!checkOnly && noRls.length) process.exitCode = 1;
} finally {
  await client.end();
}
