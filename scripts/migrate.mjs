// SQL migration runner CLI.
// Usage: npm run db:migrate   (reads DATABASE_URL from .env.local via --env-file)
//        npm run db:reset     (drops the public schema first — local development only)
import pg from "pg";

import { migrate } from "./lib/migrate.mjs";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.");
const reset = process.argv.includes("--reset");
// Judge by the parsed hostname (a remote URL can contain "localhost" elsewhere, e.g. in a password),
// and decide before connecting so a refused reset never touches the remote server.
if (reset && !["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname))
  throw new Error("Refusing to reset a non-local database.");

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  if (reset) {
    await client.query("drop schema public cascade; create schema public;");
    console.log("Dropped and recreated schema public");
  }
  await migrate(client, console.log);
  console.log("Migrations up to date");
} finally {
  await client.end();
}
