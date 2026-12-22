import { sql } from "drizzle-orm";
import { getTableConfig, type PgTable } from "drizzle-orm/pg-core";
import type { Database } from "./db";
import { sampleData } from "@shared/sample-data";
import * as schema from "@shared/schema";

// These stay out of shared/sample-data.ts, which ships in the public demo
export const SEED_PASSWORD = "password123"; // In a real app, this would be hashed
const AVATAR_URLS: Record<string, string> = {
  jsmith: "https://ui-avatars.com/api/?name=John+Smith&background=0747A6&color=fff",
  mlee: "https://ui-avatars.com/api/?name=Michelle+Lee&background=36B37E&color=fff",
  agarcia: "https://ui-avatars.com/api/?name=Alex+Garcia&background=253858&color=fff",
};

/** Adds the sample data to an empty database, all or nothing. */
export async function seedDatabase(db: Database) {
  const data = sampleData();

  await db.transaction(async (tx) => {
    const [existingUser] = await tx.select({ id: schema.users.id }).from(schema.users).limit(1);
    if (existingUser) {
      throw new Error("This database already has users, so nothing was added.");
    }

    await tx.insert(schema.users).values(
      data.users.map((user) => ({
        ...user,
        password: SEED_PASSWORD,
        avatarUrl: AVATAR_URLS[user.username],
      })),
    );
    await tx.insert(schema.businessUnits).values(data.businessUnits);
    await tx.insert(schema.tags).values(data.tags);
    await tx.insert(schema.deals).values(data.deals);
    await tx.insert(schema.dealTags).values(data.dealTags);
    await tx.insert(schema.resources).values(data.resources);
    await tx.insert(schema.comments).values(data.comments);
    await tx.insert(schema.activityLogs).values(data.activityLogs);

    // The rows above bring their own ids, so move each counter past them
    const seededTables: PgTable[] = [
      schema.users,
      schema.businessUnits,
      schema.tags,
      schema.deals,
      schema.dealTags,
      schema.resources,
      schema.comments,
      schema.activityLogs,
    ];
    for (const table of seededTables) {
      const { name } = getTableConfig(table);
      await tx.execute(
        sql`select setval(pg_get_serial_sequence(${name}, 'id'), (select max(id) from ${table}))`,
      );
    }
  });
}
