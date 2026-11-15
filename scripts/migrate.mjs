// Minimal SQL migration runner: applies db/migrations/*.sql in order, once each.
// Usage: npm run db:migrate   (reads DATABASE_URL from .env.local via --env-file)
//        npm run db:reset     (drops the public schema first — local development only)
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.");
const reset = process.argv.includes("--reset");

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  if (reset) {
    if (!/localhost|127\.0\.0\.1/.test(url))
      throw new Error("Refusing to reset a non-local database.");
    await client.query("drop schema public cascade; create schema public;");
    console.log("Dropped and recreated schema public");
  }
  await client.query(
    "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
  );
  const done = new Set(
    (await client.query("select name from schema_migrations")).rows.map((r) => r.name),
  );
  const dir = join(import.meta.dirname, "..", "db", "migrations");
  for (const file of readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    if (done.has(file)) continue;
    await client.query("begin");
    try {
      await client.query(readFileSync(join(dir, file), "utf8"));
      await client.query("insert into schema_migrations (name) values ($1)", [file]);
      await client.query("commit");
      console.log("Applied", file);
    } catch (e) {
      await client.query("rollback");
      throw e;
    }
  }
  console.log("Migrations up to date");
} finally {
  await client.end();
}
