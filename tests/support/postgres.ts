import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer, type AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import pg from "pg";
import { embeddedPostgres } from "../../scripts/embedded-postgres";
import { connectDatabase } from "../../server/db";
import { seedDatabase } from "../../server/seed";

const root = path.resolve(import.meta.dirname, "../..");

async function freePort() {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

/**
 * The Postgres server that tests use: the one TEST_DATABASE_URL names, or a temporary one.
 * This never reads DATABASE_URL, which could name a real database.
 */
export async function startPostgres(): Promise<{ url: string; stop: () => Promise<void> }> {
  if (process.env.TEST_DATABASE_URL) {
    return { url: process.env.TEST_DATABASE_URL, stop: async () => {} };
  }

  const databaseDir = await mkdtemp(path.join(tmpdir(), "dealcatalyst-test-"));
  const port = await freePort();
  const { postgres, start } = embeddedPostgres({ databaseDir, port, persistent: false });
  await postgres.initialise();
  await start();
  return {
    url: `postgres://postgres:postgres@localhost:${port}/postgres`,
    stop: async () => {
      await postgres.stop();
      await rm(databaseDir, { recursive: true, force: true });
    },
  };
}

async function runOn(url: string, statements: string[]) {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    for (const statement of statements) await client.query(statement);
  } finally {
    await client.end();
  }
}

/**
 * Creates a new database on that server, with the tables and sample data unless told otherwise.
 * It never touches the database that `serverUrl` itself names. Call `drop` when done.
 *
 * The time zone is New York, because a time zone fault can't show on a UTC database.
 */
export async function createTestDatabase(serverUrl: string, { push = true, seed = true } = {}) {
  const name = `dealcatalyst_test_${randomUUID().replaceAll("-", "")}`;
  await runOn(serverUrl, [
    `create database ${name}`,
    `alter database ${name} set timezone to 'America/New_York'`,
  ]);
  const address = new URL(serverUrl);
  address.pathname = `/${name}`;
  const url = address.href;

  if (push) {
    await promisify(execFile)(
      process.execPath,
      [path.join(root, "node_modules/drizzle-kit/bin.cjs"), "push", "--force"],
      { cwd: root, env: { ...process.env, DATABASE_URL: url } },
    );
  }
  if (push && seed) {
    const { pool, db } = connectDatabase(url);
    await seedDatabase(db).finally(() => pool.end());
  }
  return { url, drop: () => runOn(serverUrl, [`drop database ${name} with (force)`]) };
}
