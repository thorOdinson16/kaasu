// Grants or revokes the moderator flag. Usage: npm run db:promote -- <username> [--revoke]
import pg from "pg";

const url = process.env.DATABASE_URL;
const [username, flag] = process.argv.slice(2);
if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.");
if (!username) throw new Error("Usage: npm run db:promote -- <username> [--revoke]");

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  const r = await client.query(
    "update users set is_moderator = $2 where lower(username) = lower($1) and not is_seed returning username",
    [username, flag !== "--revoke"],
  );
  if (r.rowCount === 0) throw new Error(`No real (non-seeded) user named "${username}".`);
  console.log(`${r.rows[0].username} is ${flag === "--revoke" ? "no longer" : "now"} a moderator`);
} finally {
  await client.end();
}
