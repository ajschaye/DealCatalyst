import { randomUUID } from "node:crypto";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, inject, test, vi } from "vitest";
import { createDemoApi } from "@/demo/api";
import { AI_FAILED, type Ai } from "@shared/ai";
import type { ApiRouter } from "@shared/http";
import { registerRoutes } from "@shared/routes";
import type { IStorage } from "@shared/storage";
import { createApp } from "../server/app";
import { connectDatabase } from "../server/db";
import { DatabaseStorage } from "../server/storage";
import { FakeStorage } from "./support/fake-storage";
import { createTestDatabase } from "./support/postgres";

// One suite, run against the real server on Postgres and against the browser demo. A visitor should
// not be able to tell them apart. Only rows made here are changed; the five sample deals never are.

interface Reply {
  status: number;
  text: string;
  body: any;
}
type Send = (method: string, url: string, body?: unknown) => Promise<{ status: number; text: string }>;
interface Side {
  send: Send;
  stop: () => Promise<void>;
}

const run = randomUUID().slice(0, 8);
const named = (name: string) => `${name} ${run}`;
const UNKNOWN_ID = 2147483647;
// Not a number, and too big for a Postgres integer
const IMPOSSIBLE_IDS = ["abc", "9999999999"];

const workingAi: Ai = {
  generateDealSummary: async (deal) => `Summary of ${deal.company}`,
  generateMarketResearch: async (deal) => ({ content: `# Report on ${deal.company}` }),
};
const ai: Ai = { ...workingAi };

async function listen(services: { storage: IStorage; ai: Ai }): Promise<Side> {
  const server = createApp(services).listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    async send(method, url, body) {
      const res = await fetch(origin + url, {
        method,
        headers: body === undefined ? {} : { "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { status: res.status, text: await res.text() };
    },
    stop: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}

async function realSide(): Promise<Side> {
  const database = await createTestDatabase(inject("postgresUrl"));
  const { pool, db } = connectDatabase(database.url);
  const server = await listen({ storage: new DatabaseStorage(db), ai });
  return {
    send: server.send,
    async stop() {
      await server.stop();
      await pool.end();
      await database.drop();
    },
  };
}

async function demoSide(): Promise<Side> {
  const api = createDemoApi(new FakeStorage(), ai);
  return {
    async send(method, url, body) {
      const res = await api.fetch(url, { method, body: body === undefined ? undefined : JSON.stringify(body) });
      return { status: res.status, text: await res.text() };
    },
    stop: async () => {},
  };
}

/** Every key in a response, at any depth. */
function allKeys(value: unknown): string[] {
  if (value === null || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([key, child]) => [key, ...allKeys(child)]);
}

const SQL_TEXT = /failed query|insert into|delete from|select "|update "|violates|constraint|duplicate key/i;

const allRoutes: { method: string; path: string }[] = [];
const record = (method: string) => (path: string) => allRoutes.push({ method, path });
registerRoutes(
  { get: record("GET"), post: record("POST"), put: record("PUT"), delete: record("DELETE") } as ApiRouter,
  { storage: {} as IStorage, ai },
);

const NOW = expect.toSatisfy((value) => Math.abs(Date.now() - Date.parse(value)) < 30_000);
const JOHN = {
  id: 1,
  username: "jsmith",
  fullName: "John Smith",
  email: "jsmith@company.com",
  role: "bizdev",
  // The one difference between the two sides: the demo makes no request to another site
  avatarUrl: expect.toSatisfy((url) => url === null || url.startsWith("https://ui-avatars.com/")),
  createdAt: NOW,
};
const ENTERPRISE = { id: 1, name: "Enterprise Solutions", color: "#0747A6" };

describe.each([
  ["real server", realSide],
  ["web demo", demoSide],
])("%s", (_name, start) => {
  let side: Side;
  const succeeded = new Set<string>();

  beforeAll(async () => {
    side = await start();
  });
  afterAll(() => side?.stop());
  beforeEach(() => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
    Object.assign(ai, workingAi);
  });

  /** Sends a request. Every response in this suite is checked for passwords and SQL. */
  async function call(method: string, url: string, body?: unknown): Promise<Reply> {
    const { status, text } = await side.send(method, url, body);
    const parsed = text ? JSON.parse(text) : undefined;
    expect(allKeys(parsed), `${method} ${url} returned a password`).not.toContain("password");
    expect(text, `${method} ${url} returned the seed password`).not.toContain("password123");
    expect(text, `${method} ${url} returned SQL`).not.toMatch(SQL_TEXT);
    if (status < 300) {
      const { pathname } = new URL(url, "http://test.invalid");
      const route = allRoutes.find(
        ({ method: routeMethod, path }) =>
          routeMethod === method && new RegExp(`^${path.replace(/:\w+/g, "[^/]+")}$`).test(pathname),
      );
      if (route) succeeded.add(`${route.method} ${route.path}`);
    }
    return { status, text, body: parsed };
  }

  const get = async (url: string) => (await call("GET", url)).body;

  async function newDeal(fields: object = {}) {
    const input = { company: named("Deal"), dealType: "Vendor", ...fields };
    const { status, body } = await call("POST", "/api/deals", input);
    expect(status).toBe(201);
    return body;
  }

  async function expectError(reply: Promise<Reply>, status: number, message: string) {
    const { status: actual, body } = await reply;
    expect({ status: actual, body }).toEqual({ status, body: { message } });
  }

  async function expectNoContent(reply: Promise<Reply>) {
    const { status, text } = await reply;
    expect({ status, text }).toEqual({ status: 204, text: "" });
  }

  describe("every route", () => {
    test("users", async () => {
      expect(await get("/api/users")).toEqual([
        JOHN,
        expect.objectContaining({ id: 2, fullName: "Michelle Lee" }),
        expect.objectContaining({ id: 3, fullName: "Alex Garcia" }),
      ]);
    });

    test.each([
      {
        path: "business-units",
        noun: "Business unit",
        input: { name: named("Unit"), color: "#123456" },
        defaults: {},
        change: { color: "#654321" },
      },
      { path: "tags", noun: "Tag", input: { name: named("Tag") }, defaults: {}, change: { name: named("Tag 2") } },
      {
        path: "custom-fields",
        noun: "Custom field",
        input: { name: named("Field"), type: "text" },
        defaults: { required: false, options: null },
        change: { type: "enum", required: true, options: ["High", "Low"] },
      },
    ])("$path", async ({ path, noun, input, defaults, change }) => {
      const list = `/api/${path}`;
      const before = await get(list);

      const post = await call("POST", list, input);
      expect(post.status).toBe(201);
      expect(post.body).toEqual({ id: expect.any(Number), ...defaults, ...input });
      expect(await get(list)).toEqual([...before, post.body]);

      const url = `${list}/${post.body.id}`;
      const changed = { ...post.body, ...change };
      expect(await call("PUT", url, change)).toMatchObject({ status: 200, body: changed });
      // An update with nothing in it changes nothing
      expect(await call("PUT", url, {})).toMatchObject({ status: 200, body: changed });
      expect(await get(list)).toEqual([...before, changed]);

      expect((await call("POST", list, {})).status).toBe(400);
      expect((await call("PUT", url, { name: 5 })).status).toBe(400);

      await expectNoContent(call("DELETE", url));
      expect(await get(list)).toEqual(before);

      for (const id of [post.body.id, ...IMPOSSIBLE_IDS]) {
        await expectError(call("PUT", `${list}/${id}`, change), 404, `${noun} not found`);
        await expectError(call("PUT", `${list}/${id}`, {}), 404, `${noun} not found`);
        await expectError(call("DELETE", `${list}/${id}`), 404, `${noun} not found`);
      }
    });

    test("deals", async () => {
      const input = {
        company: named("Full Co"),
        website: "https://full.example.com",
        internalContact: "Ann Example",
        businessUnitId: 1,
        dealType: "Vendor",
        investmentSize: 1234,
        useCase: "A use case",
        leadOwnerId: 1,
        stage: "Due Diligence",
        customFieldValues: { Fit: "High" },
      };
      const post = await call("POST", "/api/deals", { ...input, tagIds: [2, 1], userId: 1 });
      expect(post.status).toBe(201);
      const { id } = post.body;
      const url = `/api/deals/${id}`;
      const row = {
        id,
        ...input,
        notes: null,
        aiSummary: null,
        aiMarketReportLink: null,
        aiMarketReport: null,
        lastUpdated: NOW,
        createdAt: NOW,
      };
      expect(post.body).toEqual(row);

      const tags = [
        { id: 2, name: "Healthcare" },
        { id: 1, name: "High Priority" },
      ];
      const full = { ...row, businessUnit: ENTERPRISE, leadOwner: JOHN, tags, resources: [] };
      expect(await get(url)).toEqual({ ...full, comments: [] });
      expect((await get("/api/deals"))[0]).toEqual(full);
      expect((await get("/api/activity?limit=1"))[0]).toMatchObject({ action: "Created deal", dealId: id, userId: 1 });

      const change = { company: named("Changed Co"), investmentSize: null, businessUnitId: null };
      const put = await call("PUT", url, { ...change, tagIds: [1, 3], userId: 2 });
      expect(put.status).toBe(200);
      expect(put.body).toEqual({ ...row, ...change, aiSummary: `Summary of ${change.company}` });
      expect(await call("PUT", url, {})).toMatchObject({ status: 200, body: change });
      const changed = await get(url);
      expect(changed).toMatchObject(change);
      expect(changed).not.toHaveProperty("businessUnit");
      expect(changed.tags.map((tag: { id: number }) => tag.id)).toEqual([1, 3]);
      expect((await get("/api/activity?limit=1"))[0]).toMatchObject({ action: "Updated deal", dealId: id, userId: 2 });

      expect((await call("POST", "/api/deals", { dealType: "Vendor" })).status).toBe(400);
      expect((await call("POST", "/api/deals", { ...input, investmentSize: 3_000_000_000 })).status).toBe(400);
      expect((await call("PUT", url, { company: 5 })).status).toBe(400);

      await expectNoContent(call("DELETE", url));
      for (const badId of [id, ...IMPOSSIBLE_IDS]) {
        await expectError(call("GET", `/api/deals/${badId}`), 404, "Deal not found");
        await expectError(call("PUT", `/api/deals/${badId}`, change), 404, "Deal not found");
        await expectError(call("DELETE", `/api/deals/${badId}`), 404, "Deal not found");
      }
    });

    test("a deal's tags", async () => {
      const { id } = await newDeal();
      const url = `/api/deals/${id}/tags/4`;
      const tagIds = async () => (await get(`/api/deals/${id}`)).tags.map((tag: { id: number }) => tag.id);

      const first = await call("POST", url, {});
      expect(first).toMatchObject({ status: 201, body: { dealId: id, tagId: 4 } });
      // Adding it again makes a second row, and removing it clears both
      const second = await call("POST", url, {});
      expect(second.status).toBe(201);
      expect(second.body.id).not.toBe(first.body.id);
      expect(await tagIds()).toEqual([4, 4]);
      await expectNoContent(call("DELETE", url, {}));
      expect(await tagIds()).toEqual([]);

      await expectError(call("DELETE", url), 404, "Deal tag not found");
      for (const badId of IMPOSSIBLE_IDS) {
        await expectError(call("POST", `/api/deals/${badId}/tags/4`), 404, "Deal not found");
        await expectError(call("POST", `/api/deals/${id}/tags/${badId}`), 404, "Tag not found");
        await expectError(call("DELETE", `/api/deals/${id}/tags/${badId}`), 404, "Deal tag not found");
      }
    });

    test("resources", async () => {
      const { id: dealId } = await newDeal();
      const url = `/api/deals/${dealId}/resources`;
      const input = { name: "A file", url: "https://example.com/?doc=1", type: "file" };
      const post = await call("POST", url, { ...input, userId: 1 });
      expect(post.status).toBe(201);
      expect(post.body).toEqual({ id: expect.any(Number), dealId, ...input, createdAt: NOW });
      expect(await get(url)).toEqual([post.body]);
      expect((await get(`/api/deals/${dealId}`)).resources).toEqual([post.body]);
      expect((await get("/api/activity?limit=1"))[0]).toMatchObject({ action: "Added resource", dealId });

      expect((await call("POST", url, { name: "No address" })).status).toBe(400);
      await expectNoContent(call("DELETE", `/api/resources/${post.body.id}`));
      expect(await get(url)).toEqual([]);

      for (const badId of [post.body.id, ...IMPOSSIBLE_IDS]) {
        await expectError(call("DELETE", `/api/resources/${badId}`), 404, "Resource not found");
      }
      for (const badId of IMPOSSIBLE_IDS) {
        await expectError(call("GET", `/api/deals/${badId}/resources`), 404, "Deal not found");
        await expectError(call("POST", `/api/deals/${badId}/resources`, input), 404, "Deal not found");
      }
    });

    test("comments", async () => {
      const { id: dealId } = await newDeal();
      const url = `/api/deals/${dealId}/comments`;
      const input = { userId: 1, content: "Hello" };
      const post = await call("POST", url, input);
      expect(post.status).toBe(201);
      expect(post.body).toEqual({ id: expect.any(Number), dealId, ...input, createdAt: NOW });
      expect(await get(url)).toEqual([{ ...post.body, user: JOHN }]);
      expect((await get(`/api/deals/${dealId}`)).comments).toEqual([{ ...post.body, user: JOHN }]);

      expect((await call("POST", url, { userId: 1 })).status).toBe(400);
      await expectNoContent(call("DELETE", `/api/comments/${post.body.id}`));
      expect(await get(url)).toEqual([]);

      for (const badId of [post.body.id, ...IMPOSSIBLE_IDS]) {
        await expectError(call("DELETE", `/api/comments/${badId}`), 404, "Comment not found");
      }
      for (const badId of IMPOSSIBLE_IDS) {
        await expectError(call("GET", `/api/deals/${badId}/comments`), 404, "Deal not found");
        await expectError(call("POST", `/api/deals/${badId}/comments`, input), 404, "Deal not found");
      }
    });

    test("AI actions", async () => {
      const { id, company } = await newDeal();
      const summary = await call("POST", `/api/deals/${id}/generate-summary`, { userId: 1 });
      expect(summary).toMatchObject({ status: 200, body: { aiSummary: `Summary of ${company}` } });
      expect((await get("/api/activity?limit=1"))[0]).toMatchObject({ action: "Generated AI summary", dealId: id });

      const report = await call("POST", `/api/deals/${id}/generate-market-research`, { userId: 1 });
      expect(report).toMatchObject({ status: 200, body: { report: { content: `# Report on ${company}` } } });
      expect((await get("/api/activity?limit=1"))[0]).toMatchObject({ action: "Generated market research", dealId: id });

      // Both are saved, and the older column still gets the report's title
      expect(await get(`/api/deals/${id}`)).toMatchObject({
        aiSummary: `Summary of ${company}`,
        aiMarketReport: `# Report on ${company}`,
        aiMarketReportLink: `Generated Market Report: ${company}`,
      });

      for (const action of ["generate-summary", "generate-market-research"]) {
        expect((await call("POST", `/api/deals/${id}/${action}`, { userId: "me" })).status).toBe(400);
        for (const badId of [UNKNOWN_ID, ...IMPOSSIBLE_IDS]) {
          await expectError(call("POST", `/api/deals/${badId}/${action}`, {}), 404, "Deal not found");
        }
      }
    });

    test("stats and activity", async () => {
      expect(await get("/api/dashboard/stats")).toEqual({
        totalDeals: expect.any(Number),
        activeNegotiations: expect.any(Number),
        totalInvestment: expect.any(Number),
        closedThisMonth: expect.any(Number),
      });
      const activity = await get("/api/activity?limit=1000");
      expect(activity.at(-1)).toMatchObject({ id: 1, action: "Stage Changed", user: JOHN, deal: { id: 1 } });
    });

    test("each registered route has a success case above", () => {
      expect(allRoutes).toHaveLength(30);
      expect([...succeeded].sort()).toEqual(allRoutes.map(({ method, path }) => `${method} ${path}`).sort());
    });
  });

  describe("filters, search and order", () => {
    const ids: Record<string, number> = {};
    let known: Set<number>;

    beforeAll(async () => {
      const rows: Record<string, object> = {
        closed: { stage: "Closed", dealType: "Acquisition", leadOwnerId: 1, businessUnitId: 1 },
        percent: { useCase: "a 50% b" },
        noPercent: { useCase: "a 50x b" },
        underscore: { useCase: "a_b" },
        noUnderscore: { useCase: "axb" },
        backslash: { internalContact: "c\\d" },
        noBackslash: { internalContact: "cd" },
      };
      for (const [name, fields] of Object.entries(rows)) ids[name] = (await newDeal(fields)).id;
      known = new Set([1, 2, 3, 4, 5, ...Object.values(ids)]);
    });

    /** The matching deals in order, without rows that other tests made. */
    async function find(filters: Record<string, string>) {
      const deals: { id: number }[] = await get(`/api/deals?${new URLSearchParams(filters)}`);
      return deals.map((deal) => deal.id).filter((id) => known.has(id));
    }

    test("newest first, then by newest id", async () => {
      // The sample deals share one time, and so do deal 1's comments, so only the id can order them
      expect(await find({})).toEqual([...Object.values(ids).reverse(), 5, 4, 3, 2, 1]);
      const comments: { id: number }[] = await get("/api/deals/1/comments");
      expect(comments.map((comment) => comment.id)).toEqual([2, 1]);
    });

    test("each filter, alone and together", async () => {
      expect(await find({ leadOwnerId: "2" })).toEqual([5, 2]);
      expect(await find({ businessUnitId: "1" })).toEqual([ids.closed, 4, 1]);
      expect(await find({ dealType: "Partnership" })).toEqual([4, 3, 1]);
      expect(await find({ stage: "Negotiation" })).toEqual([3, 1]);
      expect(await find({ stage: "closed" })).toEqual([ids.closed, 5]);
      expect(await find({ stage: "active", businessUnitId: "1" })).toEqual([4, 1]);
      expect(await find({ dealType: "Partnership", businessUnitId: "3" })).toEqual([3]);
      expect(await find({ stage: "Negotiation", search: "health" })).toEqual([1]);
      expect(await find({ leadOwnerId: "9999999999" })).toEqual([]);
    });

    test("search covers six columns in any letter case", async () => {
      expect(await find({ search: "aCMe hEALTH" })).toEqual([1]); // Company
      expect(await find({ search: "dUE dILIGENCE" })).toEqual([4]); // Stage
      expect(await find({ search: "aCQUISITION" })).toEqual([ids.closed]); // Deal type
      expect(await find({ search: "SHIPPING routes" })).toEqual([3]); // Notes
      expect(await find({ search: "sERIES a" })).toEqual([2]); // Use case
      expect(await find({ search: "lISA wong" })).toEqual([5]); // Internal contact
      expect(await find({ search: "globallogistics.example" })).toEqual([]); // Not the website
    });

    test("search finds %, _ and \\ themselves", async () => {
      expect(await find({ search: "%" })).toEqual([ids.percent]);
      expect(await find({ search: "50% B" })).toEqual([ids.percent]);
      expect(await find({ search: "a_b" })).toEqual([ids.underscore]);
      expect(await find({ search: "\\" })).toEqual([ids.backslash]);
      expect(await find({ search: "c\\d" })).toEqual([ids.backslash]);
    });

    test("activity is newest first and respects its limit", async () => {
      const { id: dealId } = await newDeal();
      await call("POST", `/api/deals/${dealId}/comments`, { userId: 1, content: "One" });
      await call("POST", `/api/deals/${dealId}/generate-summary`, { userId: 1 });

      const all: { id: number; action: string }[] = await get("/api/activity?limit=1000");
      expect(all.slice(0, 2).map((entry) => entry.action)).toEqual(["Generated AI summary", "Added comment"]);
      const allIds = all.map((entry) => entry.id);
      expect(allIds.slice(-3)).toEqual([3, 2, 1]);
      const top = async (query: string) =>
        (await get(`/api/activity${query}`)).map((entry: { id: number }) => entry.id);
      expect(await top("?limit=2")).toEqual(allIds.slice(0, 2));
      expect(await top("")).toEqual(allIds.slice(0, 10));
      expect(await top("?limit=abc")).toEqual(allIds.slice(0, 10));
    });
  });

  describe("errors", () => {
    test.each([
      ["business-units", { color: "#111111" }],
      ["tags", {}],
      ["custom-fields", { type: "text" }],
    ])("a name already used in %s is a 409", async (path, fields) => {
      const url = `/api/${path}`;
      const taken = named(`Taken ${path}`);
      const first = await call("POST", url, { ...fields, name: taken });
      const other = await call("POST", url, { ...fields, name: named(`Other ${path}`) });
      const message = "That name is already in use";
      await expectError(call("POST", url, { ...fields, name: taken }), 409, message);
      await expectError(call("PUT", `${url}/${other.body.id}`, { name: taken }), 409, message);
      // A record may keep its own name
      expect((await call("PUT", `${url}/${first.body.id}`, { name: taken })).status).toBe(200);
    });

    test("a business unit that a deal uses can't be deleted", async () => {
      await expectError(call("DELETE", "/api/business-units/1"), 409, "Still in use by a deal");
      expect((await get("/api/business-units"))[0]).toEqual(ENTERPRISE);
    });

    test("an unknown linked record is a 409, and nothing is saved", async () => {
      const { id } = await newDeal();
      const missing = (reply: Promise<Reply>) => expectError(reply, 409, "Linked record not found");
      const company = named("Never saved");
      const input = { company, dealType: "Vendor" };

      await missing(call("POST", "/api/deals", { ...input, leadOwnerId: UNKNOWN_ID }));
      await missing(call("POST", "/api/deals", { ...input, businessUnitId: UNKNOWN_ID }));
      await missing(call("POST", "/api/deals", { ...input, tagIds: [1, UNKNOWN_ID] }));
      await missing(call("POST", "/api/deals", { ...input, userId: UNKNOWN_ID }));
      expect(await get(`/api/deals?search=${encodeURIComponent(company)}`)).toEqual([]);

      await missing(call("PUT", `/api/deals/${id}`, { company, businessUnitId: UNKNOWN_ID }));
      await missing(call("PUT", `/api/deals/${id}`, { company, tagIds: [UNKNOWN_ID] }));
      expect(await get(`/api/deals/${id}`)).toMatchObject({ company: named("Deal"), tags: [] });

      const resource = { name: "x", url: "https://x.example", type: "link" };
      await missing(call("POST", `/api/deals/${id}/tags/${UNKNOWN_ID}`));
      await missing(call("POST", `/api/deals/${UNKNOWN_ID}/tags/1`));
      await missing(call("POST", `/api/deals/${UNKNOWN_ID}/comments`, { userId: 1, content: "x" }));
      await missing(call("POST", `/api/deals/${id}/comments`, { userId: UNKNOWN_ID, content: "x" }));
      await missing(call("POST", `/api/deals/${UNKNOWN_ID}/resources`, resource));
      await missing(call("POST", `/api/deals/${id}/generate-summary`, { userId: UNKNOWN_ID }));

      // Too big for JavaScript to hold exactly, but still only an id that nobody has
      await missing(call("POST", "/api/deals", { ...input, userId: 2 ** 60 }));
      await missing(call("PUT", `/api/deals/${id}`, { tagIds: [2 ** 60] }));
    });
  });

  describe("deletes", () => {
    test("deleting a deal removes everything that belongs to it", async () => {
      const { id } = await newDeal({ userId: 1, tagIds: [1] });
      const url = `/api/deals/${id}`;
      const comment = await call("POST", `${url}/comments`, { userId: 1, content: "Bye" });
      const resource = await call("POST", `${url}/resources`, { name: "r", url: "https://r.example", type: "link" });

      await expectNoContent(call("DELETE", url, { userId: 1 }));
      expect(await get(`${url}/comments`)).toEqual([]);
      expect(await get(`${url}/resources`)).toEqual([]);
      expect((await call("DELETE", `/api/comments/${comment.body.id}`)).status).toBe(404);
      expect((await call("DELETE", `/api/resources/${resource.body.id}`)).status).toBe(404);
      expect((await call("DELETE", `${url}/tags/1`)).status).toBe(404);
      const activity: { dealId: number }[] = await get("/api/activity?limit=1000");
      expect(activity.filter((entry) => entry.dealId === id)).toEqual([]);
    });

    test("deleting a tag takes it off its deals", async () => {
      const tag = await call("POST", "/api/tags", { name: named("Short-lived") });
      const { id } = await newDeal({ tagIds: [1, tag.body.id] });
      await expectNoContent(call("DELETE", `/api/tags/${tag.body.id}`));
      expect((await get(`/api/deals/${id}`)).tags).toEqual([{ id: 1, name: "High Priority" }]);
    });
  });

  describe("side effects", () => {
    test("a comment is logged and moves its deal to the top", async () => {
      const { id } = await newDeal();
      const { lastUpdated } = await newDeal();
      // Deals saved in the same millisecond are ordered by id, so the comment must come later
      await vi.waitFor(() => expect(Date.now()).toBeGreaterThan(Date.parse(lastUpdated)), { interval: 1 });
      const comment = await call("POST", `/api/deals/${id}/comments`, { userId: 3, content: "Bump" });
      expect((await get("/api/deals"))[0].id).toBe(id);
      expect((await get("/api/activity?limit=1"))[0]).toMatchObject({
        action: "Added comment",
        dealId: id,
        userId: 3,
        details: { commentId: comment.body.id },
      });
    });

    test("stats follow each change", async () => {
      const stats = () => get("/api/dashboard/stats");
      const before = await stats();
      const { id } = await newDeal({ stage: "Negotiation", investmentSize: 1000 });
      expect(await stats()).toEqual({
        ...before,
        totalDeals: before.totalDeals + 1,
        activeNegotiations: before.activeNegotiations + 1,
        totalInvestment: before.totalInvestment + 1000,
      });
      await call("PUT", `/api/deals/${id}`, { stage: "Closed", investmentSize: 400 });
      expect(await stats()).toEqual({
        ...before,
        totalDeals: before.totalDeals + 1,
        closedThisMonth: before.closedThisMonth + 1,
        totalInvestment: before.totalInvestment + 400,
      });
      await call("DELETE", `/api/deals/${id}`);
      expect(await stats()).toEqual(before);
    });

    test("saving a deal with notes writes its summary", async () => {
      const { id, company, aiSummary } = await newDeal({ notes: "Some notes" });
      expect(aiSummary).toBe(`Summary of ${company}`);
      expect((await get(`/api/deals/${id}`)).aiSummary).toBe(aiSummary);
    });
  });

  describe("AI failures", () => {
    const broken = () => Promise.reject(new Error("provider detail"));
    const failures: [string, Ai][] = [
      ["throws", { generateDealSummary: broken, generateMarketResearch: broken }],
      [
        "answers with blank text",
        { generateDealSummary: async () => "  ", generateMarketResearch: async () => ({ content: "" }) },
      ],
    ];

    test.each(failures)("when the AI %s, the earlier text is kept", async (_how, failing) => {
      const { id } = await newDeal();
      await call("POST", `/api/deals/${id}/generate-summary`, {});
      await call("POST", `/api/deals/${id}/generate-market-research`, {});
      const before = await get(`/api/deals/${id}`);
      const lastActivity = await get("/api/activity?limit=1");

      Object.assign(ai, failing);
      for (const action of ["generate-summary", "generate-market-research"]) {
        await expectError(call("POST", `/api/deals/${id}/${action}`, { userId: 1 }), 502, AI_FAILED);
      }
      expect(await get(`/api/deals/${id}`)).toEqual(before);
      expect(await get("/api/activity?limit=1")).toEqual(lastActivity);
    });

    test.each(failures)("when the AI %s, a deal is still saved", async (_how, failing) => {
      Object.assign(ai, failing);
      const { id, company, aiSummary } = await newDeal({ notes: "Some notes" });
      expect(aiSummary).toBeNull();

      Object.assign(ai, workingAi);
      await call("POST", `/api/deals/${id}/generate-summary`, {});
      Object.assign(ai, failing);
      const kept = { notes: "New notes", aiSummary: `Summary of ${company}` };
      expect(await call("PUT", `/api/deals/${id}`, { notes: "New notes" })).toMatchObject({ status: 200, body: kept });
      expect(await get(`/api/deals/${id}`)).toMatchObject(kept);
    });
  });
});

test("an unexpected error says only Internal Server Error, and its detail goes to the log", async () => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});
  const error = new Error("marker: select * from users");
  const storage: Partial<IStorage> = { getTags: () => Promise.reject(error) };
  const server = await listen({ storage: storage as IStorage, ai });
  const reply = await server.send("GET", "/api/tags");
  await server.stop();
  expect(reply).toEqual({ status: 500, text: '{"message":"Internal Server Error"}' });
  expect(logged).toHaveBeenCalledWith(error);
  vi.restoreAllMocks();
});
