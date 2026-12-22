import "../server/env"; // First, so DATABASE_URL is loaded before it is read
import { connectDatabase } from "../server/db";
import { seedDatabase } from "../server/seed";

const { pool, db } = connectDatabase();
try {
  await seedDatabase(db);
  console.log("Added the sample data: 3 users and 5 deals.");
} catch (err) {
  console.error(`Could not seed the database: ${(err as Error).message}`);
  process.exitCode = 1;
} finally {
  await pool.end();
}
