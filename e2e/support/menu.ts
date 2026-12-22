import { expect, type Page } from "@playwright/test";
import { toast } from "./demo-page";

/** Every menu item and button is present, and a click shows its notice or a real page. Never the 404 page. */
export async function checkMenu(page: Page, home: string) {
  const notFound = page.getByText("404 Page Not Found");
  const sidebar = page.locator("aside");
  await page.goto(home);

  async function expectNotice(title: string, description: string | RegExp = "This feature is coming soon.") {
    await expect(toast(page, title)).toContainText(description);
    await expect(notFound).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Deal Dashboard" })).toBeVisible();
  }

  for (const name of ["Companies", "Pipeline", "Reports", "User Management"]) {
    await sidebar.getByRole("button", { name, exact: true }).click();
    await expectNotice(name);
  }
  for (const name of ["Your Profile", "Settings", "Sign out"]) {
    await page.getByRole("button", { name: "John Smith" }).click();
    await page.getByRole("menuitem", { name, exact: true }).click();
    await expectNotice(name, name === "Sign out" ? "This app has no login" : undefined);
  }
  await page.getByRole("button", { name: /^More actions for/ }).first().click();
  await expectNotice("More actions");

  // Each view shows its notice on all three tabs
  for (const view of ["Grid", "Kanban"]) {
    await page.getByRole("button", { name: `${view} view` }).click();
    for (const tab of ["Active Deals", "Closed Deals", "All Deals"]) {
      await page.getByRole("tab", { name: tab }).click();
      await expect(page.getByRole("tabpanel")).toContainText(`${view} view is coming soon.`);
    }
  }

  // Every link leads to a real page
  await expect(sidebar.getByRole("link", { name: "Strategic Partnerships" })).toBeVisible();
  const links = await page.getByRole("link").evaluateAll((all) => all.map((link) => (link as HTMLAnchorElement).href));
  expect(new Set(links).size).toBe(5); // The dashboard, three business units and Field Management
  for (const link of new Set(links)) {
    await page.goto(link);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Deal Dashboard|Custom Field Management/);
    await expect(notFound).toHaveCount(0);
  }
}
