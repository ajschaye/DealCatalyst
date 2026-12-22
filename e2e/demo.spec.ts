import { expect, type Page } from "@playwright/test";
import { SAMPLE_DEALS } from "@shared/sample-data";
import { addDeal, BASE, choose, companies, stat, test, toast } from "./support/demo-page";
import { checkMenu } from "./support/menu";

// The built demo in a real browser, served by vercel.json's rules. Each test starts as a new visitor.

const ACTIVE = ["MediTech Solutions", "Global Logistics Corp", "TechStart Innovation", "Acme Health Systems"];
const tagRow = (page: Page, tag: string) => page.getByRole("button", { name: `Remove tag ${tag}` });
const filter = (page: Page, index: number) => page.getByRole("main").getByRole("combobox").nth(index);
const [STAGE, OWNER, UNIT, TYPE] = [0, 1, 2, 3];

test.describe("main actions", () => {
  test("a new visitor sees the sample deals", async ({ page }) => {
    await page.goto(BASE);
    await expect(page.getByRole("note")).toContainText("Web demo.");
    await expect(companies(page)).toHaveText(ACTIVE);
    await expect(page.getByRole("button", { name: "John Smith" })).toContainText("JS");
    await expect(stat(page, "Total Deals")).toHaveText("5");
    await expect(stat(page, "Active Negotiations")).toHaveText("2");
    await expect(stat(page, "Total Investment")).toHaveText("$1.3M");
    await expect(stat(page, "Closed This Month")).toHaveText("1");
    await expect(page.locator("img")).toHaveCount(0);
  });

  test("a new deal shows in the table and the stats, and survives a reload", async ({ page }) => {
    await page.goto(BASE);
    await expect(companies(page)).toHaveText(ACTIVE);
    await addDeal(
      page,
      { "Company Name": "Visitor Co", "Investment Size": "700000", "Internal Notes": "Some notes" },
      { "Lead Owner": "Michelle Lee", "Business Unit": "Growth & Startups", "Deal Type": "Vendor", "Deal Stage": "Negotiation" },
    );
    await expect(toast(page, "Deal Created")).toBeVisible();

    const check = async () => {
      await expect(companies(page)).toHaveText(["Visitor Co", ...ACTIVE]);
      const row = page.getByRole("row", { name: "Visitor Co" });
      for (const text of ["Michelle Lee", "Negotiation", "Growth & Startups", "Vendor", "$700,000"]) {
        await expect(row).toContainText(text);
      }
      await expect(stat(page, "Total Deals")).toHaveText("6");
      await expect(stat(page, "Active Negotiations")).toHaveText("3");
      await expect(stat(page, "Total Investment")).toHaveText("$2.0M");
    };
    await check();
    await page.reload();
    await check();
  });

  test("an edit shows on the deal page, in the table and in the stats", async ({ page }) => {
    await page.goto(BASE);
    await page.getByRole("button", { name: "Edit Acme Health Systems" }).click();
    await page.getByRole("button", { name: "Edit Deal" }).click();
    await expect(page.getByLabel("Company Name")).toHaveValue("Acme Health Systems");
    await page.getByLabel("Company Name").fill("Acme Renamed");
    await page.getByLabel("Investment Size").fill("");
    await choose(page, page.getByLabel("Deal Stage"), "Closed");
    await page.getByRole("button", { name: "Update Deal" }).click();

    await expect(toast(page, "Deal Updated")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "Acme Renamed" })).toBeVisible();
    await expect(page.getByText("Not specified")).toBeVisible(); // The investment size is cleared
    await expect(page.getByText("Closed", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Back to Dashboard" }).click();
    await expect(companies(page)).toHaveText(ACTIVE.slice(0, 3));
    await page.getByRole("tab", { name: "Closed Deals" }).click();
    await expect(companies(page)).toHaveText(["Acme Renamed", "InnovateCo"]);
    await expect(page.getByRole("row", { name: "Acme Renamed" })).toContainText("Not specified");
    await expect(stat(page, "Active Negotiations")).toHaveText("1");
    await expect(stat(page, "Total Investment")).toHaveText("$1.1M");
    await expect(stat(page, "Closed This Month")).toHaveText("2");
  });

  test("tabs, filters, Reset and the sidebar's business units", async ({ page }) => {
    await page.goto(BASE);
    // Each tab's table is titled with the tab's name
    for (const [tab, expected] of [
      ["Active Deals", ACTIVE],
      ["Closed Deals", ["InnovateCo"]],
      ["All Deals", ["InnovateCo", ...ACTIVE]],
    ] as const) {
      await page.getByRole("tab", { name: tab }).click();
      await expect(companies(page)).toHaveText([...expected]);
      await expect(page.getByRole("tabpanel").getByText(/^(Active|Closed|All) Deals$/)).toHaveText(tab);
    }

    const apply = page.getByRole("button", { name: "Apply Filters" });
    const reset = page.getByRole("button", { name: "Reset", exact: true });
    for (const [index, option, expected] of [
      [OWNER, "Michelle Lee", ["InnovateCo", ACTIVE[2]]],
      [UNIT, "Strategic Partnerships", [ACTIVE[1]]],
      [TYPE, "Investment", ["InnovateCo", ACTIVE[2]]],
    ] as const) {
      await choose(page, filter(page, index), option);
      await apply.click();
      await expect(companies(page)).toHaveText([...expected]);
      await reset.click();
      await expect(companies(page)).toHaveText(["InnovateCo", ...ACTIVE]);
    }

    await page.locator("aside").getByRole("link", { name: "Enterprise Solutions" }).click();
    await expect(page).toHaveURL(/\/apps\/dealcatalyst\/?\?businessUnitId=1$/);
    await expect(companies(page)).toHaveText([ACTIVE[0], ACTIVE[3]]);
    await expect(filter(page, UNIT)).toHaveText("Enterprise Solutions");
    await page.getByRole("tab", { name: "Active Deals" }).click();
    await choose(page, filter(page, STAGE), "Negotiation");
    await apply.click();
    await expect(companies(page)).toHaveText([ACTIVE[3]]);
    await reset.click();
    await expect(companies(page)).toHaveText(ACTIVE);
    await expect(filter(page, UNIT)).toHaveText("All Units");
  });

  test("the stage filter works on the All Deals tab too, and Closed Deals ignores it", async ({ page }) => {
    await page.goto(BASE);
    await choose(page, filter(page, STAGE), "Negotiation");
    await page.getByRole("button", { name: "Apply Filters" }).click();
    await expect(companies(page)).toHaveText([ACTIVE[1], ACTIVE[3]]);
    await page.getByRole("tab", { name: "All Deals" }).click();
    await expect(companies(page)).toHaveText([ACTIVE[1], ACTIVE[3]]);
    await page.getByRole("tab", { name: "Closed Deals" }).click();
    await expect(companies(page)).toHaveText(["InnovateCo"]);
  });

  test("the deal form says what is wrong and saves nothing", async ({ page }) => {
    await page.goto(`${BASE}/deals/new`);
    await page.getByLabel("Website").fill("not an address");
    await page.getByRole("button", { name: "Create Deal" }).click();
    await expect(page.getByText("Company name is required")).toBeVisible();
    await expect(page.getByText("Invalid URL")).toBeVisible();
    await page.goto(BASE);
    await expect(companies(page)).toHaveText(ACTIVE);
  });

  test("search works in any case, and a filter applied straight after typing keeps both", async ({ page }) => {
    await page.clock.install();
    await page.goto(BASE);
    await expect(companies(page)).toHaveText(ACTIVE);
    const search = page.getByPlaceholder("Search deals...");
    await search.fill("aCME hEALTH");
    await expect(companies(page)).toHaveText(["Acme Health Systems"]);

    await search.fill("");
    await expect(companies(page)).toHaveText(ACTIVE);
    await choose(page, filter(page, OWNER), "John Smith");
    // Stop the page's clock, so both happen within the 300 ms that search waits for typing to stop
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    await search.fill("hospital");
    await page.getByRole("button", { name: "Apply Filters" }).click();
    await page.clock.runFor(600);
    await page.clock.resume();
    await expect(companies(page)).toHaveText(["Acme Health Systems"]);
    await search.fill("");
    await expect(companies(page)).toHaveText([ACTIVE[0], ACTIVE[3]]);
  });

  test("tags, resources and comments", async ({ page, guard }) => {
    await page.goto(`${BASE}/deals/4`);
    await expect(tagRow(page, "Healthcare")).toBeVisible();

    await page.getByRole("button", { name: "Add Tag" }).click();
    await page.getByRole("option", { name: "International" }).click();
    await expect(tagRow(page, "International")).toBeVisible();
    await page.getByRole("button", { name: "Add Tag" }).click();
    await page.getByPlaceholder("New tag name").fill("Visitor tag");
    await page.getByRole("button", { name: "Create", exact: true }).click();
    await expect(tagRow(page, "Visitor tag")).toBeVisible();
    await tagRow(page, "Healthcare").click();
    await expect(tagRow(page, "Healthcare")).toHaveCount(0);

    await page.getByPlaceholder("Add a comment...").fill("A visitor's comment");
    await page.getByRole("button", { name: "Post Comment" }).click();
    await expect(toast(page, "Comment Added")).toBeVisible();
    await expect(page.getByText("A visitor's comment", { exact: true })).toBeVisible();

    await page.getByRole("tab", { name: "Details" }).click();
    await expect(page.getByText("No resources linked yet.")).toBeVisible();
    await page.getByRole("button", { name: "Add Resource" }).click();
    const address = "https://example.com/?doc=visitor-file";
    await page.getByLabel("Resource Name").fill("Visitor file");
    await page.getByLabel("Resource URL").fill(address);
    await page.getByRole("dialog").getByRole("button", { name: "Add Resource" }).click();
    guard.allow(address);
    await page.getByRole("button", { name: "Open Visitor file" }).click();
    await expect.poll(() => guard.opened).toEqual([address]);

    await page.reload();
    await expect(tagRow(page, "International")).toBeVisible();
    await expect(tagRow(page, "Visitor tag")).toBeVisible();
    await expect(tagRow(page, "Healthcare")).toHaveCount(0);
    await expect(page.getByText("A visitor's comment", { exact: true })).toBeVisible();
    await page.getByRole("tab", { name: "Details" }).click();
    await page.getByRole("button", { name: "Delete Visitor file" }).click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText("No resources linked yet.")).toBeVisible();
  });

  test("custom fields can be added, edited and deleted", async ({ page }) => {
    await page.goto(BASE);
    await page.locator("aside").getByRole("link", { name: "Field Management" }).click();
    await page.getByRole("button", { name: "Add New Field" }).click();
    await page.getByLabel("Field Name").fill("Strategic Fit");
    await choose(page, page.getByLabel("Field Type"), "Dropdown");
    await page.getByPlaceholder("Option value").fill("High");
    await page.getByRole("button", { name: "Add Option" }).click();
    await page.getByRole("button", { name: "Add Field" }).click();
    const row = page.getByRole("row", { name: /Strategic Fit/ });
    await expect(row).toContainText("Dropdown");
    await expect(row).toContainText("High");

    await row.getByRole("button").first().click();
    await page.getByLabel("Field Name").fill("Strategic Fit 2");
    await page.getByRole("button", { name: "Update Field" }).click();
    await expect(page.getByRole("cell", { name: "Strategic Fit 2", exact: true })).toBeVisible();
    await page.reload();
    await page.getByRole("row", { name: /Strategic Fit 2/ }).getByRole("button").last().click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText("No custom fields have been created yet.")).toBeVisible();
  });
});

test.describe("AI", () => {
  /** Generates both texts on the open deal's AI tab, checks how they are shown, and returns them. */
  async function generateBoth(page: Page) {
    await page.getByRole("tab", { name: "AI Tools" }).click();
    const panel = page.getByRole("tabpanel");
    await panel.getByRole("button", { name: "Generate Summary" }).click();
    await expect(toast(page, "Summary Generated")).toBeVisible();
    await expect(panel.getByText("Sample response")).toHaveCount(1);
    const summary = await panel.locator("p").first().innerText();

    await panel.getByRole("button", { name: "Generate Market Research" }).click();
    await expect(panel.getByRole("button", { name: "View Report" })).toBeVisible();
    await expect(panel.getByText("Sample response")).toHaveCount(2);
    return { summary, report: await readReport(page) };
  }

  /** Opens the report and reads it to the end, as a visitor would. */
  async function readReport(page: Page) {
    await page.getByRole("button", { name: "View Report" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Sample response")).toBeVisible();
    const report = dialog.getByRole("region", { name: "Report" });
    await expect(report.getByRole("heading", { level: 2 })).toHaveCount(7);
    await expect(report.getByRole("heading", { name: "7. Recommendation" })).not.toBeInViewport();
    await report.hover();
    await page.mouse.wheel(0, 20_000);
    await expect(report.locator(".prose > :last-child")).toBeInViewport({ ratio: 1 });
    const text = await report.innerText();
    expect(text).not.toMatch(/^#|\*\*/m); // Formatted, not raw Markdown
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    return text;
  }

  test("each sample deal has its own summary and report", async ({ page }) => {
    const summaries = new Set<string>();
    const reports = new Set<string>();
    for (const { id, company } of SAMPLE_DEALS) {
      await page.goto(`${BASE}/deals/${id}`);
      await expect(page.getByRole("heading", { level: 1, name: company })).toBeVisible();
      const { summary, report } = await generateBoth(page);
      for (const text of [summary, report]) {
        expect(text).toContain(company);
        expect(text).not.toContain("Sample template");
      }
      summaries.add(summary);
      reports.add(report);
    }
    expect([summaries.size, reports.size]).toEqual([5, 5]);
  });

  test("a visitor's deal gets a labelled template, which can be made again and survives a reload", async ({ page }) => {
    await page.goto(BASE);
    await addDeal(page, { "Company Name": "Visitor Co" });
    await page.getByRole("button", { name: "Edit Visitor Co" }).click();
    const { summary, report } = await generateBoth(page);
    for (const text of [summary, report]) expect(text).toMatch(/^Sample template for Visitor Co\./);

    await page.getByRole("button", { name: "Regenerate Summary" }).click();
    await expect(toast(page, "Summary Generated")).toBeVisible();
    await page.getByRole("button", { name: "Regenerate report" }).click();
    await expect(toast(page, "Market Research Generated")).toBeVisible();

    await page.reload();
    await page.getByRole("tab", { name: "AI Tools" }).click();
    await expect(page.getByRole("tabpanel")).toContainText(summary);
    expect(await readReport(page)).toBe(report);
  });

  // A picture would contact another site as soon as the report opens, and `guard` fails the test if one does
  test("a report shows no pictures", async ({ page }) => {
    const company = "Picture Co ![x](https://other-site.example/p.png)";
    await page.goto(BASE);
    await addDeal(page, { "Company Name": company });
    await page.getByRole("button", { name: `Edit ${company}` }).click();
    await page.getByRole("tab", { name: "AI Tools" }).click();
    await page.getByRole("button", { name: "Generate Market Research" }).click();
    await page.getByRole("button", { name: "View Report" }).click();

    const report = page.getByRole("region", { name: "Report" });
    await expect(report.getByRole("heading", { level: 2 })).toHaveCount(7);
    await expect(report).toContainText("Sample template for Picture Co");
    await expect(report).not.toContainText("![x]"); // It was read as a picture, not shown as plain text
    await expect(report.locator("img")).toHaveCount(0);
  });
});

test("Reset demo brings back the five deals and touches no other app's data", async ({ page }) => {
  await page.goto(BASE);
  await page.evaluate(() => localStorage.setItem("another-app", "its data"));
  await addDeal(page, { "Company Name": "Visitor Co" });
  await page.getByPlaceholder("Search deals...").fill("Visitor");
  await expect(companies(page)).toHaveText(["Visitor Co"]);
  await page.getByRole("button", { name: "Edit Visitor Co" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Visitor Co" })).toBeVisible();

  await page.getByRole("button", { name: "Reset demo" }).click();
  await expect(page.getByRole("heading", { name: "Deal Dashboard" })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`${BASE}/?$`));
  await expect(companies(page)).toHaveText(ACTIVE);
  await expect(stat(page, "Total Deals")).toHaveText("5");
  expect(await page.evaluate(() => localStorage.getItem("another-app"))).toBe("its data");
  await page.reload();
  await expect(companies(page)).toHaveText(ACTIVE);
});

test("the demo works when the browser blocks storage", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Access is denied for this document.", "SecurityError");
      },
    });
  });
  await page.goto(BASE);
  await expect(companies(page)).toHaveText(ACTIVE);
  await addDeal(page, { "Company Name": "Visitor Co" });
  await expect(companies(page)).toHaveText(["Visitor Co", ...ACTIVE]);
  await page.getByRole("button", { name: "Reset demo" }).click();
  await expect(companies(page)).toHaveText(ACTIVE);
});

test("every menu item is there, and none leads to the 404 page", async ({ page }) => {
  await checkMenu(page, BASE);
});

test("with more than one page, a filter chosen on page 2 shows its matches", async ({ page }) => {
  await page.goto(BASE);
  for (const number of [1, 2, 3, 4]) await addDeal(page, { "Company Name": `Extra ${number}` });
  await page.getByRole("tab", { name: "All Deals" }).click();
  await expect(companies(page)).toHaveCount(8);
  await page.getByRole("button", { name: "2", exact: true }).click();
  await expect(companies(page)).toHaveText(["Acme Health Systems"]);
  await choose(page, filter(page, OWNER), "Alex Garcia");
  await page.getByRole("button", { name: "Apply Filters" }).click();
  await expect(companies(page)).toHaveText(["Global Logistics Corp"]);
});
