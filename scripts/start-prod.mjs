// Starts the built server (.output) against Supabase: real accounts, Supabase Postgres.
// Usage: npm run start:prod   (reads .env.local via --env-file; run `npm run build` first)
// Needs in .env.local: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_DB_URL, SITE_URL.
// DATABASE_URL is deliberately ignored here so a local database can never be served by mistake.
import { existsSync } from "node:fs";

const required = ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_DB_URL", "SITE_URL"];
const missing = required.filter((k) => !process.env[k]?.trim());
if (missing.length) {
  console.error(`Missing in .env.local: ${missing.join(", ")} (values are never printed).`);
  process.exit(1);
}
if (!/^https:\/\//.test(process.env.SITE_URL)) {
  console.error("SITE_URL must be the public https address, e.g. https://abhi.tail8644ad.ts.net");
  process.exit(1);
}
if (!existsSync(new URL("../.output/server/index.mjs", import.meta.url))) {
  console.error("No build found. Run `npm run build` first.");
  process.exit(1);
}

process.env.DATABASE_URL = process.env.SUPABASE_DB_URL;
process.env.AUTH_PROVIDER = "supabase";
process.env.NODE_ENV = "production";
process.env.PORT ??= "3000";
process.env.HOST ??= "127.0.0.1"; // only the Tailscale proxy needs to reach it

console.log(
  `Kaasu (Supabase mode) on http://127.0.0.1:${process.env.PORT}, public: ${process.env.SITE_URL}`,
);
await import("../.output/server/index.mjs");
