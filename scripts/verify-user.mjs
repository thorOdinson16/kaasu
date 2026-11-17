// Marks a real user as a verified contributor, with a short public note (e.g. a registration number).
// Usage: npm run db:verify -- <username> "<note>"      |      npm run db:verify -- <username> --revoke
// Verification is a policy decision made by the operator: check credentials before running this.
import pg from "pg";

const url = process.env.DATABASE_URL;
const [username, noteOrFlag] = process.argv.slice(2);
if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.");
if (!username || !noteOrFlag)
  throw new Error('Usage: npm run db:verify -- <username> "<note>" | --revoke');
const revoke = noteOrFlag === "--revoke";

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  const r = await client.query(
    "update users set verified_note = $2 where lower(username) = lower($1) and not is_seed returning username",
    [username, revoke ? null : noteOrFlag.slice(0, 120)],
  );
  if (r.rowCount === 0) throw new Error(`No real (non-seeded) user named "${username}".`);
  console.log(`${r.rows[0].username} is ${revoke ? "no longer" : "now"} a verified contributor`);
} finally {
  await client.end();
}
