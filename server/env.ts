import { existsSync } from "node:fs";

// Loads .env from the folder the command runs in. Settings already in the environment win.
// Only the entry points (index.ts and the seed script) import this, so tests never read .env.
if (existsSync(".env")) process.loadEnvFile();
