import type pg from "pg";

export function migrate(client: pg.Client, log?: (...args: unknown[]) => void): Promise<void>;
