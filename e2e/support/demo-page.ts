import { test as base, expect, type Locator, type Page } from "@playwright/test";
import { DEMO_PORT, SITE_PORT } from "./ports";

export const BASE = "/apps/dealcatalyst";
const OWN_ORIGINS = [DEMO_PORT, SITE_PORT].map((port) => `http://127.0.0.1:${port}`);

interface Guard {
  /** Addresses on other sites that a test opens on purpose. They are blocked, and recorded here. */
  opened: string[];
  allow(url: string): void;
}

/** Fails any test in which the demo logs an error, has a failed request, or contacts another site. */
export const test = base.extend<{ guard: Guard }>({
  guard: [
    async ({ context }, use) => {
      const problems: string[] = [];
      const allowed: string[] = [];
      const opened: string[] = [];

      context.on("weberror", (error) => problems.push(`page error: ${error.error()}`));
      context.on("console", (message) => {
        if (message.type() === "error") problems.push(`console error: ${message.text()}`);
      });
      context.on("requestfailed", (request) => {
        if (!allowed.includes(request.url())) problems.push(`failed: ${request.url()}`);
      });
      context.on("response", (response) => {
        if (response.status() >= 400) problems.push(`${response.status()}: ${response.url()}`);
      });
      const isElsewhere = (url: URL) => /^https?:$/.test(url.protocol) && !OWN_ORIGINS.includes(url.origin);
      await context.route(isElsewhere, (route) => {
        const url = route.request().url();
        if (allowed.includes(url)) opened.push(url);
        else problems.push(`another site: ${url}`);
        return route.abort();
      });

      await use({ opened, allow: (url) => allowed.push(url) });
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

/** The companies in the deal table, in order. */
export const companies = (page: Page) => page.locator("tbody tr td:first-child .font-medium");

/** One of the four numbers above the deal table. */
export const stat = (page: Page, title: string) =>
  page.getByText(title, { exact: true }).locator("xpath=following-sibling::p");

/** The message that pops up in the corner. */
export const toast = (page: Page, text: string) =>
  page.locator('li[data-state="open"]').filter({ hasText: text });

export async function choose(page: Page, field: Locator, option: string) {
  await field.click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

/** Opens the New Deal form from the header, fills it in and saves. */
export async function addDeal(page: Page, fields: Record<string, string>, choices: Record<string, string> = {}) {
  await page.getByRole("button", { name: "New Deal" }).click();
  for (const [label, value] of Object.entries(fields)) await page.getByLabel(label).fill(value);
  for (const [label, option] of Object.entries(choices)) await choose(page, page.getByLabel(label), option);
  await page.getByRole("button", { name: "Create Deal" }).click();
  await expect(page.getByRole("heading", { name: "Deal Dashboard" })).toBeVisible();
}
