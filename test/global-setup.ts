import pg from "pg";

import { migrate } from "../scripts/lib/migrate.mjs";
import { seed } from "../scripts/lib/seed";

/*
 * Creates a throwaway Postgres database (migrated and seeded) for the server tests and drops it
 * afterwards. Needs DATABASE_URL pointing at any database on a server where we may CREATE DATABASE
 * (read from .env.local if not already set). Without one, the database tests are skipped.
 */

interface Project {
  provide: (key: "dbUrl", value: string | null) => void;
}

export default async function setup(project: Project) {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    /* no .env.local — rely on the environment (CI sets DATABASE_URL) */
  }
  const base = process.env["DATABASE_URL"];
  if (!base) {
    console.warn("[tests] DATABASE_URL not set: skipping database tests");
    project.provide("dbUrl", null);
    return;
  }

  const name = `kaasu_test_${process.pid}_${Date.now()}`;
  const admin = new pg.Client({ connectionString: base });
  try {
    await admin.connect();
    await admin.query(`create database ${name}`);
  } catch (e) {
    console.warn(`[tests] cannot create a test database (${(e as Error).message}): skipping`);
    await admin.end().catch(() => {});
    project.provide("dbUrl", null);
    return;
  }

  const url = new URL(base);
  url.pathname = `/${name}`;
  const client = new pg.Client({ connectionString: url.toString() });
  await client.connect();
  try {
    await migrate(client);
    await seed(client);
  } finally {
    await client.end();
  }
  project.provide("dbUrl", url.toString());

  return async () => {
    // Drop even if a pool is still connected.
    await admin.query(`drop database if exists ${name} with (force)`);
    await admin.end();
  };
}
