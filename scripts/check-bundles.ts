import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { SEED_PASSWORD } from "../server/seed";

// Searches the built files of both versions. Run `npm run build` and `npm run build:demo` first.
const DEMO_CODE = "dealcatalyst-demo"; // The demo's storage key

function builtText(folder: string) {
  const dir = path.resolve(import.meta.dirname, "..", "dist", folder);
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => readFileSync(path.join(entry.parentPath, entry.name), "utf8"))
    .join("\n");
}

const real = builtText("public");
const demo = builtText("demo");
const problems: string[] = [];
const check = (ok: boolean, problem: string) => ok || problems.push(problem);

check(!real.includes(DEMO_CODE), "The real build holds demo code.");
check(real.includes("replit.com"), "The real build has lost the Replit script.");
// Also proves that the searches below look at the right files
check(demo.includes(DEMO_CODE), "The demo build holds no demo code.");
for (const text of [
  "OPENAI_API_KEY",
  "api.openai.com",
  SEED_PASSWORD,
  "ui-avatars.com",
  "images.unsplash.com",
  "replit.com",
]) {
  check(!demo.includes(text), `The demo build holds "${text}".`);
}
check(!/\bsk-[A-Za-z0-9_-]{20,}/.test(demo + real), "A build holds what looks like an OpenAI key.");

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("Both builds hold only what they should.");
