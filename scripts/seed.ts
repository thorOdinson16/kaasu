// Loads the fictional demo contributors, posts and comments into Postgres. Idempotent.
// Usage: npm run db:seed
import pg from "pg";

import { seed } from "./lib/seed";

const url = process.env["DATABASE_URL"];
if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.");

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  const n = await seed(client);
  console.log(`Seeded ${n.users} users, ${n.posts} posts, ${n.comments} comments`);
} finally {
  await client.end();
}
