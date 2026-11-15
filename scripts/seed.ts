// Loads the fictional demo contributors, posts and comments into Postgres. Idempotent.
// Usage: npm run db:seed
import pg from "pg";

import { seedComments } from "../src/data/comments";
import { seedPosts } from "../src/data/posts";
import { users } from "../src/data/users";

const url = process.env["DATABASE_URL"];
if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.");

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  await client.query("begin");

  const ids = new Map<string, string>();
  for (const u of users) {
    const r = await client.query<{ id: string }>(
      `insert into users (username, display_name, is_seed) values ($1, $2, true)
       on conflict (lower(username)) do update set display_name = excluded.display_name
       returning id`,
      [u.username, u.displayName],
    );
    ids.set(u.username, r.rows[0]!.id);
  }

  for (const p of seedPosts) {
    const author = ids.get(p.author);
    if (!author) throw new Error(`Seed post ${p.id} has unknown author ${p.author}`);
    await client.query(
      `insert into posts (id, author_id, community, flair, title, body, tags, companies, instruments,
                          news_id, research, image, link, base_votes, base_saves, created_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
       on conflict (id) do update set title = excluded.title, body = excluded.body,
         tags = excluded.tags, companies = excluded.companies, instruments = excluded.instruments,
         flair = excluded.flair, community = excluded.community, research = excluded.research,
         base_votes = excluded.base_votes, base_saves = excluded.base_saves`,
      [
        p.id,
        author,
        p.community,
        p.flair,
        p.title,
        p.body,
        p.tags,
        p.companies,
        p.instruments,
        p.newsId ?? null,
        p.research ? JSON.stringify(p.research) : null,
        p.image ?? null,
        p.link ?? null,
        p.votes,
        p.saves,
        new Date(p.createdAt),
      ],
    );
  }

  for (const c of seedComments) {
    const author = ids.get(c.author);
    if (!author) throw new Error(`Seed comment ${c.id} has unknown author ${c.author}`);
    await client.query(
      `insert into comments (id, post_id, parent_id, author_id, body, base_votes, created_at)
       values ($1,$2,$3,$4,$5,$6,$7)
       on conflict (id) do update set body = excluded.body, base_votes = excluded.base_votes`,
      [c.id, c.postId, c.parentId, author, c.body, c.votes, new Date(c.createdAt)],
    );
  }

  await client.query("commit");
  console.log(
    `Seeded ${users.length} users, ${seedPosts.length} posts, ${seedComments.length} comments`,
  );
} catch (e) {
  await client.query("rollback");
  throw e;
} finally {
  await client.end();
}
