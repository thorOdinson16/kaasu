import pg from "pg";

/*
 * Postgres connection (server only). Reads DATABASE_URL, which vite.config.ts loads from
 * .env.local in development. On Node the pool is kept on globalThis so dev-server reloads
 * reuse it.
 *
 * On Cloudflare Workers a connection cannot outlive the request that opened it, so there is no
 * shared pool: every query (or checked-out client) opens its own connection and closes it
 * afterwards. Point DATABASE_URL at the Supabase *transaction pooler* string in that case, so
 * the churn is cheap.
 */

const g = globalThis as { __kaasuPool?: pg.Pool };

const onWorkers = () =>
  typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

function connectionString() {
  const cs = process.env["DATABASE_URL"];
  if (!cs) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env.local and run `npm run db:reset`.",
    );
  }
  return cs;
}

/** The slice of pg.Pool the app uses. */
export type Db = {
  query<T extends pg.QueryResultRow = pg.QueryResultRow>(
    text: string,
    params?: unknown[],
  ): Promise<pg.QueryResult<T>>;
  connect(): Promise<pg.PoolClient>;
};

const workerDb: Db = {
  async query<T extends pg.QueryResultRow>(text: string, params?: unknown[]) {
    const client = new pg.Client({ connectionString: connectionString() });
    await client.connect();
    try {
      return await client.query<T>(text, params);
    } finally {
      await client.end().catch(() => {});
    }
  },
  async connect() {
    const client = new pg.Client({ connectionString: connectionString() });
    await client.connect();
    // Callers use the pool contract: release() hands the connection back. Here that means close.
    return Object.assign(client, {
      release: () => void client.end().catch(() => {}),
    }) as unknown as pg.PoolClient;
  },
};

export const pool = (): Db =>
  onWorkers()
    ? workerDb
    : (g.__kaasuPool ??= new pg.Pool({ connectionString: connectionString(), max: 10 }));

export const query = <T extends pg.QueryResultRow = pg.QueryResultRow>(
  text: string,
  params?: unknown[],
) => pool().query<T>(text, params);
