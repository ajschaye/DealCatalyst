import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "@shared/schema";

export function connectDatabase(connectionString = process.env.DATABASE_URL) {
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL must be set. Did you copy .env.example to .env?",
    );
  }

  const pool = new pg.Pool({ connectionString });
  // Without a listener, Node exits when Postgres drops an idle connection
  pool.on("error", (err) => console.error("Database connection lost:", err.message));
  return { pool, db: drizzle({ client: pool, schema }) };
}

export type Database = ReturnType<typeof connectDatabase>["db"];
