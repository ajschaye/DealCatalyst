import { execFile } from "node:child_process";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { createServer, type AddressInfo } from "node:net";
import path from "node:path";
import { promisify } from "node:util";
import pg from "pg";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, inject, test, vi } from "vitest";
import { AI_FAILED } from "@shared/ai";
import { createApp } from "../server/app";
import { connectDatabase } from "../server/db";
import { OpenAiService } from "../server/openai";
import { DatabaseStorage } from "../server/storage";
import { answer, startOpenAiStub, type StubReply } from "./support/openai-stub";
import { createTestDatabase, startPostgres } from "./support/postgres";

// What only the real server has: OpenAI, Postgres itself, the seed and the schema push.

const root = path.resolve(import.meta.dirname, "..");
const TABLES = [
  "activity_logs",
  "business_units",
  "comments",
  "custom_fields",
  "deal_tags",
  "deals",
  "resources",
  "tags",
  "users",
];

async function withClient<T>(url: string, work: (client: pg.Client) => Promise<T>): Promise<T> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return await work(client);
  } finally {
    await client.end();
  }
}

/** Every row of every table. */
const allRows = (url: string) =>
  withClient(url, async (client) => {
    const rows: Record<string, Record<string, unknown>[]> = {};
    for (const table of TABLES) rows[table] = (await client.query(`select * from ${table} order by id`)).rows;
    return rows;
  });

/** Runs one of the repo's npm scripts on this database, with nobody there to answer a question. */
async function runScript(script: string, databaseUrl: string) {
  const running = promisify(execFile)("npm", ["run", script], {
    cwd: root,
    env: { ...process.env, DATABASE_URL: databaseUrl },
    timeout: 25_000,
  });
  running.child.stdin?.end();
  return running.then(
    ({ stdout, stderr }) => ({ code: 0, output: stdout + stderr }),
    (err) => ({ code: err.code ?? err.signal, output: err.stdout + err.stderr }),
  );
}

let logged: string[];
beforeEach(() => {
  logged = [];
  const keep = (...parts: unknown[]) => void logged.push(parts.join(" "));
  vi.spyOn(console, "log").mockImplementation(keep);
  vi.spyOn(console, "error").mockImplementation(keep);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("a running server", () => {
  let database: Awaited<ReturnType<typeof createTestDatabase>>;
  let openai: Awaited<ReturnType<typeof startOpenAiStub>>;
  const cleanups: (() => Promise<unknown>)[] = [];

  beforeAll(async () => {
    database = await createTestDatabase(inject("postgresUrl"));
    openai = await startOpenAiStub();
  });
  afterEach(async () => {
    for (const cleanup of cleanups.splice(0)) await cleanup();
    openai.requests.length = 0;
  });
  afterAll(async () => {
    await openai?.close();
    await database?.drop();
  });

  /** The real app with the real OpenAI client, which reads these settings on its first call. */
  async function startServer(apiKey: string | null = "test-key") {
    vi.stubEnv("OPENAI_API_KEY", apiKey ?? undefined);
    vi.stubEnv("OPENAI_BASE_URL", openai.url);
    const { pool, db } = connectDatabase(database.url);
    const server = createApp({ storage: new DatabaseStorage(db), ai: new OpenAiService() }).listen(0, "127.0.0.1");
    await once(server, "listening");
    cleanups.push(async () => {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
      await pool.end();
    });
    const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    return async (method: string, url: string, body?: unknown) => {
      const res = await fetch(origin + url, {
        method,
        headers: { "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const text = await res.text();
      return { status: res.status, text, body: text ? JSON.parse(text) : undefined };
    };
  }

  test.each([
    ["generate-summary", "  The answer.\n", { aiSummary: "The answer." }],
    ["generate-market-research", "# The report", { report: { content: "# The report" } }],
  ])("%s asks OpenAI about the deal", async (action, text, reply) => {
    openai.reply = answer(text);
    vi.stubEnv("OPENAI_MODEL", undefined);
    const call = await startServer();
    expect(await call("POST", `/api/deals/3/${action}`, {})).toMatchObject({ status: 200, body: reply });

    expect(openai.requests).toHaveLength(1);
    const [request] = openai.requests;
    expect(request).toMatchObject({
      method: "POST",
      path: "/v1/responses",
      authorization: "Bearer test-key",
      body: { model: "gpt-6-luna", store: false, max_output_tokens: 16_000, reasoning: { effort: "low" } },
    });
    for (const fact of ["Global Logistics Corp", "Strategic Partnerships", "supply chain", "International"]) {
      expect(request.body.input).toContain(fact);
    }

    const usage = logged.filter((line) => line.startsWith("OpenAI "));
    expect(usage).toHaveLength(1);
    expect(usage[0]).toMatch(/input=101 cached=7 output=202 reasoning=33/);
    expect(logged.join("\n")).not.toContain("test-key");
  });

  test("OPENAI_MODEL changes the model", async () => {
    openai.reply = answer("Text");
    vi.stubEnv("OPENAI_MODEL", "another-model");
    const call = await startServer();
    await call("POST", "/api/deals/3/generate-summary", {});
    expect(openai.requests[0].body.model).toBe("another-model");
  });

  const providerError = (status: number): StubReply => ({
    status,
    body: { error: { message: "marker: Incorrect API key provided: test-key", type: "x", code: "x" } },
  });
  test.each<[string, StubReply]>([
    ["a bad key", providerError(401)],
    ["a rate limit", providerError(429)],
    ["an outage", providerError(500)],
    ["an incomplete answer", answer("marker: half an ans", "incomplete")],
    ["an empty answer", answer("  ")],
  ])("%s is a 502 after one request, with none of OpenAI's text", async (_what, reply) => {
    openai.reply = reply;
    const call = await startServer();
    for (const action of ["generate-summary", "generate-market-research"]) {
      openai.requests.length = 0;
      const { status, body } = await call("POST", `/api/deals/4/${action}`, {});
      expect({ status, body }).toEqual({ status: 502, body: { message: AI_FAILED } });
      expect(openai.requests).toHaveLength(1);
    }
    expect((await call("GET", "/api/deals/4")).body).toMatchObject({ aiSummary: null, aiMarketReport: null });
    expect(logged.join("\n")).not.toContain("test-key");
  });

  test.each([
    ["missing", null],
    ["empty", ""],
  ])("with the OpenAI key %s, only the AI buttons stop working", async (_how, key) => {
    const call = await startServer(key);
    for (const action of ["generate-summary", "generate-market-research"]) {
      const { status, body } = await call("POST", `/api/deals/4/${action}`, {});
      expect({ status, body }).toEqual({
        status: 503,
        body: { message: "Set OPENAI_API_KEY in .env to use AI features" },
      });
    }
    const start = Date.now();
    const created = await call("POST", "/api/deals", { company: "Keyless Co", dealType: "Vendor", notes: "Notes" });
    expect(created).toMatchObject({ status: 201, body: { notes: "Notes", aiSummary: null } });
    expect(Date.now() - start).toBeLessThan(2000);
    expect(openai.requests).toEqual([]);
  });

  test("times are right although Postgres is in New York", async () => {
    expect(await withClient(database.url, async (client) => (await client.query("show timezone")).rows)).toEqual([
      { TimeZone: "America/New_York" },
    ]);
    const call = await startServer("");
    const deal = (await call("POST", "/api/deals", { company: "Clock Co", dealType: "Vendor", userId: 1 })).body;
    const url = `/api/deals/${deal.id}`;
    await call("POST", `${url}/comments`, { userId: 1, content: "Now" });
    await call("POST", `${url}/resources`, { name: "r", url: "https://r.example", type: "link" });

    const saved = (await call("GET", url)).body;
    const [activity] = (await call("GET", "/api/activity?limit=1")).body;
    const times = {
      dealCreated: saved.createdAt,
      dealUpdated: saved.lastUpdated,
      comment: saved.comments[0].createdAt,
      resource: saved.resources[0].createdAt,
      activity: activity.createdAt,
    };
    for (const [name, time] of Object.entries(times)) {
      expect(Math.abs(Date.now() - Date.parse(time)), name).toBeLessThan(5000);
    }
  });

  test("losing every database connection doesn't stop the server", async () => {
    const call = await startServer("");
    // Several requests at once open several connections, which then sit idle
    await Promise.all(Array.from({ length: 5 }, () => call("GET", "/api/deals")));
    const ended = await withClient(database.url, async (client) => {
      const { rows } = await client.query(
        "select pg_terminate_backend(pid) from pg_stat_activity where datname = current_database() and backend_type = 'client backend' and pid <> pg_backend_pid()",
      );
      return rows.length;
    });
    expect(ended).toBeGreaterThan(1);
    await vi.waitFor(() => {
      const reports = logged.filter((line) => line.startsWith("Database connection lost"));
      expect(reports).toHaveLength(ended);
    });
    expect((await call("GET", "/api/deals")).status).toBe(200);
  });
});

test("the seed fills a new database once", async () => {
  const database = await createTestDatabase(inject("postgresUrl"), { seed: false });
  const { pool, db } = connectDatabase(database.url);
  try {
    expect(await runScript("db:seed", database.url)).toMatchObject({ code: 0 });
    const seeded = await allRows(database.url);
    expect(seeded.deals.map((deal) => deal.stage)).toEqual([
      "Negotiation",
      "Discovery",
      "Negotiation",
      "Due Diligence",
      "Closed",
    ]);
    for (const user of seeded.users) expect(user.avatar_url).toMatch(/^https:\/\/ui-avatars\.com\//);
    for (const deal of await new DatabaseStorage(db).getDeals()) {
      expect(Math.abs(Date.now() - deal.lastUpdated.getTime())).toBeLessThan(30_000);
    }

    const again = await runScript("db:seed", database.url);
    expect(again.code).toBe(1);
    expect(again.output).toContain("This database already has users, so nothing was added.");
    expect(await allRows(database.url)).toEqual(seeded);

    // The seed sets its own ids, so each table's counter must have moved past them
    const storage = new DatabaseStorage(db);
    const user = { username: "new", password: "x", fullName: "New User", email: "new@example.com" };
    const link = { dealId: 1, userId: 1 };
    const created = {
      users: await storage.createUser(user),
      business_units: await storage.createBusinessUnit({ name: "New", color: "#000000" }),
      tags: await storage.createTag({ name: "New" }),
      custom_fields: await storage.createCustomField({ name: "New", type: "text" }),
      deals: await storage.createDeal({ company: "New", dealType: "Vendor" }),
      deal_tags: await storage.addTagToDeal(1, 1),
      resources: await storage.createResource({ dealId: 1, name: "New", url: "https://new.example", type: "link" }),
      comments: await storage.createComment({ ...link, content: "New" }),
      activity_logs: await storage.logActivity({ ...link, action: "New" }),
    };
    for (const table of TABLES) {
      expect(created[table as keyof typeof created].id, table).toBe(seeded[table].length + 1);
    }
  } finally {
    await pool.end();
    await database.drop();
  }
}, 60_000);

test("an older database upgrades with a plain db:push and keeps every row", async () => {
  const database = await createTestDatabase(inject("postgresUrl"), { push: false });
  try {
    const fixture = readFileSync(path.join(import.meta.dirname, "fixtures/base-commit.sql"), "utf8");
    await withClient(database.url, (client) => client.query(fixture));
    const before = await allRows(database.url);
    expect(before.deals[0]).not.toHaveProperty("ai_market_report");

    const { code, output } = await runScript("db:push", database.url);
    expect(output).toContain("Changes applied");
    expect(code).toBe(0);

    const after = await allRows(database.url);
    expect(after).toEqual({
      ...before,
      deals: before.deals.map((deal) => ({ ...deal, ai_market_report: null })),
    });
    expect(after.deals.map((deal) => deal.ai_market_report_link)).toEqual([
      "Generated Market Report: Acme Health Systems",
      null,
      null,
      null,
      "Generated Market Report: InnovateCo",
    ]);
  } finally {
    await database.drop();
  }
}, 60_000);

test("the test setup never connects to DATABASE_URL", async () => {
  let connections = 0;
  const realDatabase = createServer((socket) => {
    connections++;
    socket.destroy();
  }).listen(0, "127.0.0.1");
  await once(realDatabase, "listening");
  const { port } = realDatabase.address() as AddressInfo;
  vi.stubEnv("DATABASE_URL", `postgres://postgres:postgres@127.0.0.1:${port}/real`);
  vi.stubEnv("TEST_DATABASE_URL", undefined);

  const postgres = await startPostgres();
  try {
    const database = await createTestDatabase(postgres.url);
    expect((await allRows(database.url)).deals).toHaveLength(5);
  } finally {
    await postgres.stop();
    realDatabase.close();
  }
  expect(connections).toBe(0);
}, 60_000);
