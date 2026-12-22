import { existsSync } from "node:fs";
import path from "node:path";
import { embeddedPostgres } from "./embedded-postgres";

// Runs a Postgres for people who don't have one. The address matches .env.example.
const databaseDir = path.resolve(import.meta.dirname, "..", ".local-db");
const database = "dealcatalyst";
const port = 5433;

const { postgres, start } = embeddedPostgres({ databaseDir, port, persistent: true });

// A folder that is already set up must not be set up again
if (!existsSync(path.join(databaseDir, "PG_VERSION"))) await postgres.initialise();
await start();

const client = postgres.getPgClient();
await client.connect();
const { rowCount } = await client.query("select 1 from pg_database where datname = $1", [database]);
if (!rowCount) await client.query(`create database ${database}`);
await client.end();

let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  await postgres.stop();
  console.log("\nPostgres stopped. Your data is kept in .local-db.");
  process.exit(0);
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);

console.log(`Postgres is running on localhost:${port}. Keep this terminal open; Ctrl-C stops it.`);
