import type { TestProject } from "vitest/node";
import { startPostgres } from "./support/postgres";

declare module "vitest" {
  interface ProvidedContext {
    /** Pass this to createTestDatabase. */
    postgresUrl: string;
  }
}

export default async function setup(project: TestProject) {
  const postgres = await startPostgres();
  project.provide("postgresUrl", postgres.url);
  return postgres.stop;
}
