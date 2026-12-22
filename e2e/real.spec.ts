import { spawn, type ChildProcess } from "node:child_process";
import path from "node:path";
import { expect, test as base, type Page } from "@playwright/test";
import { answer, startOpenAiStub } from "../tests/support/openai-stub";
import { createTestDatabase, startPostgres } from "../tests/support/postgres";
import { addDeal, companies, toast } from "./support/demo-page";
import { checkMenu } from "./support/menu";
import { REAL_PORT } from "./support/ports";

// The production build of the real app, started with `npm start`, on Postgres and a stand-in for OpenAI.

const HOME = `http://127.0.0.1:${REAL_PORT}`;
const REPORT = [
  "# Report from the model",
  ...Array.from({ length: 60 }, (_, i) => `## Section ${i + 1}\n\nSome **findings**.`),
  "The very last line.",
].join("\n\n");

let stops: (() => Promise<unknown>)[] = [];
let openai: Awaited<ReturnType<typeof startOpenAiStub>>;

base.beforeAll(async () => {
  base.setTimeout(120_000);
  const postgres = await startPostgres();
  stops.push(postgres.stop);
  const database = await createTestDatabase(postgres.url);
  stops.push(database.drop);
  openai = await startOpenAiStub();
  stops.push(openai.close);

  const server = spawn("npm", ["start"], {
    cwd: path.resolve(import.meta.dirname, ".."),
    detached: true, // So that stopping it also stops the server that npm starts
    stdio: "inherit",
    env: {
      ...process.env,
      DATABASE_URL: database.url,
      OPENAI_API_KEY: "test-key",
      OPENAI_BASE_URL: openai.url,
      OPENAI_MODEL: "",
      PORT: String(REAL_PORT),
      HOST: "127.0.0.1",
    },
  });
  stops.push(() => stop(server));
  await expect(async () => {
    expect((await fetch(`${HOME}/api/deals`)).status).toBe(200);
  }).toPass({ timeout: 30_000 });
});

base.afterAll(async () => {
  for (const stopOne of stops.reverse()) await stopOne();
  stops = [];
});

const stop = (server: ChildProcess) =>
  new Promise<void>((resolve) => {
    if (server.exitCode !== null) return resolve();
    server.once("exit", () => resolve());
    process.kill(-server.pid!, "SIGTERM");
  });

/** Answers requests to other sites with nothing, and lists them. */
const test = base.extend<{ otherSites: string[] }>({
  otherSites: [
    async ({ context }, use) => {
      const asked: string[] = [];
      await context.route(
        (url) => /^https?:$/.test(url.protocol) && url.origin !== HOME,
        (route) => {
          asked.push(route.request().url());
          return route.fulfill({ status: 200, body: "" });
        },
      );
      await use(asked);
    },
    { auto: true },
  ],
});

async function openReport(page: Page) {
  await page.getByRole("tab", { name: "AI Tools" }).click();
  await page.getByRole("button", { name: "View Report" }).click();
  const report = page.getByRole("region", { name: "Report" });
  await expect(report.getByRole("heading", { name: "Report from the model" })).toBeVisible();
  await expect(report.getByText("The very last line.")).not.toBeInViewport();
  await report.hover();
  await page.mouse.wheel(0, 50_000);
  await expect(report.getByText("The very last line.")).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Escape");
}

test("a report is saved, shown in full after a reload, and kept when the AI fails", async ({ page, otherSites }) => {
  openai.reply = answer("A summary from the model.");
  await page.goto(HOME);
  await addDeal(page, { "Company Name": "Real Co", "Internal Notes": "Some notes" });
  await expect(companies(page).first()).toHaveText("Real Co");
  await page.getByRole("button", { name: "Edit Real Co" }).click();
  await expect(page.getByText("A summary from the model.")).toBeVisible();

  openai.reply = answer(REPORT);
  await page.getByRole("tab", { name: "AI Tools" }).click();
  await page.getByRole("button", { name: "Generate Market Research" }).click();
  await expect(toast(page, "Market Research Generated")).toBeVisible();
  await page.reload();
  await openReport(page);

  openai.reply = { status: 500, body: { error: { message: "provider detail" } } };
  await page.getByRole("button", { name: "Regenerate report" }).click();
  const error = toast(page, "Error");
  await expect(error).toContainText(
    "Failed to generate market research: The AI service could not complete this request. Please try again later.",
  );
  await expect(error).not.toContainText(/provider detail|[{}]/);
  await page.reload();
  await openReport(page);

  // Nothing from the demo, and everything the app had before
  await expect(page.getByText("Reset demo")).toHaveCount(0);
  await expect(page.getByText("Sample response")).toHaveCount(0);
  await page.goto(`${HOME}/deals/1`); // Its comments show their authors' pictures
  await expect(page.getByText("Had a great meeting with their CTO today.")).toBeVisible();
  for (const site of ["images.unsplash.com", "ui-avatars.com", "replit.com"]) {
    await expect.poll(() => otherSites.some((url) => new URL(url).hostname === site), site).toBe(true);
  }
});

test("every menu item is there, and none leads to the 404 page", async ({ page }) => {
  await checkMenu(page, `${HOME}/`);
});

test("a deal in a stage that is no longer listed still opens, and keeps its stage", async ({ page, request }) => {
  const created = await request.post(`${HOME}/api/deals`, {
    data: { company: "Older Co", dealType: "Vendor", stage: "Closed Won" },
  });
  const { id } = await created.json();
  await page.goto(HOME);
  await expect(page.getByRole("row", { name: "Older Co" })).toContainText("Closed Won");
  await page.goto(`${HOME}/deals/${id}`);
  await expect(page.getByText("Closed Won", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Edit Deal" }).click();
  await expect(page.getByLabel("Deal Stage")).toHaveText("Closed Won");
  await page.getByLabel("Company Name").fill("Older Co 2");
  await page.getByRole("button", { name: "Update Deal" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Older Co 2" })).toBeVisible();
  await expect(page.getByText("Closed Won", { exact: true })).toBeVisible();
});
