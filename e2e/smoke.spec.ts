import { expect, test } from "@playwright/test";

test("the demo opens with its sample deals", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("MediTech Solutions")).toBeVisible();
  await expect(page.getByRole("button", { name: "Reset demo" })).toBeVisible();
});
