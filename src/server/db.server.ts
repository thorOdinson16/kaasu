import pg from "pg";

/*
 * Local Postgres connection (server only). Reads DATABASE_URL, which vite.config.ts loads from
 * .env.local in development. The pool is kept on globalThis so dev-server reloads reuse it.
 *
 * Migrating to Supabase later: point DATABASE_URL at the Supabase connection string, move
 * db/migrations into Supabase, and replace server/auth.server.ts with Supabase Auth.
 */

const g = globalThis as { __kaasuPool?: pg.Pool };

function create() {
  const connectionString = process.env["DATABASE_URL"];
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env.local and run `npm run db:reset`.",
    );
  }
  return new pg.Pool({ connectionString, max: 10 });
}

export const pool = (): pg.Pool => (g.__kaasuPool ??= create());

export const query = <T extends pg.QueryResultRow = pg.QueryResultRow>(
  text: string,
  params?: unknown[],
) => pool().query<T>(text, params);
