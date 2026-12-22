import { afterAll, beforeAll, expect, inject, test } from "vitest";
import { connectDatabase } from "../server/db";
import { DatabaseStorage } from "../server/storage";
import { createTestDatabase } from "./support/postgres";

let database: Awaited<ReturnType<typeof createTestDatabase>>;
beforeAll(async () => {
  database = await createTestDatabase(inject("postgresUrl"));
});
afterAll(() => database?.drop());

test("a new test database holds the sample deals", async () => {
  const { pool, db } = connectDatabase(database.url);
  const deals = await new DatabaseStorage(db).getDeals();
  await pool.end();
  expect(deals.map((deal) => deal.id)).toEqual([5, 4, 3, 2, 1]);
});
