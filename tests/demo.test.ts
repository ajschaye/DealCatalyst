import { describe, expect, test } from "vitest";
import { createDemoApi, type DemoApi } from "@/demo/api";
import { SAMPLE_AI_TEXT } from "@/demo/sample-ai-text";
import { STORAGE_KEY } from "@/demo/storage";
import type { Ai } from "@shared/ai";
import { SAMPLE_DEALS } from "@shared/sample-data";
import { FakeStorage } from "./support/fake-storage";

async function call(api: DemoApi, method: string, url: string, body?: unknown) {
  const res = await api.fetch(url, { method, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : undefined };
}

const companies = async (api: DemoApi) =>
  (await call(api, "GET", "/api/deals")).body.map((deal: { company: string }) => deal.company);
const sampleCompanies = SAMPLE_DEALS.map((deal) => deal.company).reverse();
const newDeal = (company: string) => ({ company, dealType: "Vendor" });

/** The JSON that a visitor with one extra deal has stored. */
async function savedJson() {
  const store = new FakeStorage();
  await call(createDemoApi(store), "POST", "/api/deals", newDeal("Saved Co"));
  return JSON.parse(store.getItem(STORAGE_KEY)!);
}

class BrokenReads extends FakeStorage {
  override getItem(): string | null {
    throw new DOMException("The operation is insecure.", "SecurityError");
  }
}
class BrokenWrites extends FakeStorage {
  override setItem() {
    throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
  }
}

const withSaved = (json: string) => () => {
  const store = new FakeStorage();
  store.items.set(STORAGE_KEY, json);
  return store;
};

describe("broken browser storage still gives a working demo", () => {
  test.each<[string, () => Storage | undefined | Promise<Storage>]>([
    ["no storage at all", () => undefined],
    ["empty", () => new FakeStorage()],
    ["reading throws", () => new BrokenReads()],
    ["writing throws", () => new BrokenWrites()],
    ["corrupt JSON", withSaved("{not json")],
    ["null", withSaved("null")],
    ["an empty object", withSaved("{}")],
    ["an old version", async () => withSaved(JSON.stringify({ ...(await savedJson()), version: 0 }))()],
    ["a missing list", async () => withSaved(JSON.stringify({ ...(await savedJson()), deals: undefined }))()],
  ])("%s", async (_name, makeStore) => {
    const api = createDemoApi(await makeStore());
    expect(await companies(api)).toEqual(sampleCompanies);

    const created = await call(api, "POST", "/api/deals", newDeal("Visitor Co"));
    expect(created.status).toBe(201);
    expect((await call(api, "GET", `/api/deals/${created.body.id}`)).body.company).toBe("Visitor Co");
    expect(await companies(api)).toEqual(["Visitor Co", ...sampleCompanies]);

    api.reset();
    expect(await companies(api)).toEqual(sampleCompanies);
  });

  test("once a write fails, reads use memory and not the older stored copy", async () => {
    const store = new FakeStorage();
    const api = createDemoApi(store);
    await call(api, "POST", "/api/deals", newDeal("Before Co"));
    store.setItem = () => {
      throw new DOMException("The quota has been exceeded.", "QuotaExceededError");
    };

    await call(api, "POST", "/api/deals", newDeal("After Co"));
    expect(await companies(api)).toEqual(["After Co", "Before Co", ...sampleCompanies]);

    api.reset();
    expect(await companies(api)).toEqual(sampleCompanies);
  });
});

describe("persistence", () => {
  test("a later visit finds the work, with dates that still work", async () => {
    const store = new FakeStorage();
    const first = createDemoApi(store);
    const { body: deal } = await call(first, "POST", "/api/deals", newDeal("Kept Co"));
    await call(first, "POST", `/api/deals/${deal.id}/comments`, { userId: 1, content: "Kept comment" });

    const second = createDemoApi(store);
    const { body } = await call(second, "GET", `/api/deals/${deal.id}`);
    expect(body).toMatchObject({ company: "Kept Co", comments: [{ content: "Kept comment" }] });
    expect(Math.abs(Date.now() - Date.parse(body.lastUpdated))).toBeLessThan(5000);
    // Sorting by date and "this month" both need real dates, not text
    expect((await companies(second))[0]).toBe("Kept Co");
    expect((await call(second, "GET", "/api/dashboard/stats")).body.closedThisMonth).toBe(1);
  });

  test("two tabs that write in turn keep both changes", async () => {
    const store = new FakeStorage();
    const [tabA, tabB] = [createDemoApi(store), createDemoApi(store)];
    await companies(tabA);
    await companies(tabB);
    await call(tabA, "POST", "/api/deals", newDeal("Tab A Co"));
    await call(tabB, "POST", "/api/deals", newDeal("Tab B Co"));
    await call(tabA, "POST", "/api/tags", { name: "Tab A tag" });

    for (const tab of [tabA, tabB]) {
      expect(await companies(tab)).toEqual(["Tab B Co", "Tab A Co", ...sampleCompanies]);
      expect((await call(tab, "GET", "/api/tags")).body.at(-1).name).toBe("Tab A tag");
    }
  });

  test("only the demo's own key is ever written or removed", async () => {
    const store = new FakeStorage();
    store.items.set("another-app", "its data");
    const api = createDemoApi(store);
    await call(api, "POST", "/api/deals", newDeal("Some Co"));
    api.reset();
    await companies(api);
    expect([...store.touched]).toEqual(["dealcatalyst-demo:v1"]);
    expect(store.getItem("another-app")).toBe("its data");
  });

  test("Closed This Month is 1 at first and after a reset", async () => {
    const api = createDemoApi(new FakeStorage());
    const closed = async () => (await call(api, "GET", "/api/dashboard/stats")).body.closedThisMonth;
    expect(await closed()).toBe(1);
    await call(api, "DELETE", "/api/deals/5");
    expect(await closed()).toBe(0);
    api.reset();
    expect(await closed()).toBe(1);
  });
});

test.each(["the same tab", "another tab"])(
  "a comment posted in %s while a summary is being written survives",
  async (where) => {
    let finish!: (text: string) => void;
    const text = new Promise<string>((resolve) => (finish = resolve));
    let started!: () => void;
    const aiCalled = new Promise<void>((resolve) => (started = resolve));
    const slowAi: Ai = {
      generateDealSummary: () => {
        started();
        return text;
      },
      generateMarketResearch: async () => ({ content: "unused" }),
    };
    const store = new FakeStorage();
    const api = createDemoApi(store, slowAi);
    const commenter = where === "the same tab" ? api : createDemoApi(store);

    const summary = call(api, "POST", "/api/deals/2/generate-summary", { userId: 1 });
    await aiCalled;
    await call(commenter, "POST", "/api/deals/2/comments", { userId: 1, content: "Meanwhile" });
    finish("The summary");
    expect((await summary).status).toBe(200);

    const { body } = await call(api, "GET", "/api/deals/2");
    expect(body.aiSummary).toBe("The summary");
    expect(body.comments.map((comment: { content: string }) => comment.content)).toEqual(["Meanwhile"]);
  },
);

describe("sample AI text", () => {
  const summaryOf = async (api: DemoApi, id: number): Promise<string> =>
    (await call(api, "POST", `/api/deals/${id}/generate-summary`, {})).body.aiSummary;
  const reportOf = async (api: DemoApi, id: number): Promise<string> =>
    (await call(api, "POST", `/api/deals/${id}/generate-market-research`, {})).body.report.content;

  test("the five sample deals have five different summaries and reports, each about its company", async () => {
    const api = createDemoApi(new FakeStorage());
    const summaries = new Set<string>();
    const reports = new Set<string>();
    for (const { id, company } of SAMPLE_DEALS) {
      const summary = await summaryOf(api, id);
      const report = await reportOf(api, id);
      for (const text of [summary, report]) {
        expect(text).toContain(company);
        expect(text).not.toContain("Sample template");
      }
      summaries.add(summary);
      reports.add(report);
    }
    expect([summaries.size, reports.size]).toEqual([5, 5]);
  });

  test.each([
    ["company", "Renamed Co"],
    ["dealType", "Vendor"],
    ["useCase", "Something else"],
    ["businessUnitId", 1],
  ])("a sample deal with a new %s gets the template", async (field, value) => {
    const api = createDemoApi(new FakeStorage());
    await call(api, "PUT", "/api/deals/3", { [field]: value });
    const company = field === "company" ? value : "Global Logistics Corp";
    const start = `Sample template for ${company}.`;
    expect((await summaryOf(api, 3)).startsWith(start)).toBe(true);
    expect((await reportOf(api, 3)).startsWith(start)).toBe(true);
  });

  test.each([
    ["notes", "New notes"],
    ["investmentSize", 900_000],
  ])("new %s change the summary only, because the report never uses them", async (field, value) => {
    const api = createDemoApi(new FakeStorage());
    const report = await reportOf(api, 3);
    await call(api, "PUT", "/api/deals/3", { [field]: value });
    expect((await summaryOf(api, 3)).startsWith("Sample template for Global Logistics Corp.")).toBe(true);
    expect(await reportOf(api, 3)).toBe(report);
  });

  // These can change while the saved text still shows, so the text must not state them
  test("no saved report gives an amount, and no saved text names a contact", () => {
    for (const { id } of SAMPLE_DEALS) {
      const { summary, report } = SAMPLE_AI_TEXT[id];
      expect(report).not.toContain("$");
      for (const { internalContact } of SAMPLE_DEALS) {
        expect(summary + report).not.toContain(internalContact);
      }
    }
  });
});
