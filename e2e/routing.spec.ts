import { expect, type Page } from "@playwright/test";
import { BASE, companies, test } from "./support/demo-page";
import { DEMO_PORT, SITE_PORT } from "./support/ports";

// Every address in the plan's Hosting table, on the project's own address and through a stand-in for
// the website, which takes /apps/dealcatalyst off the front.

const PROJECT = `http://127.0.0.1:${DEMO_PORT}`;
const SITE = `http://127.0.0.1:${SITE_PORT}`;

const showsDashboard = async (page: Page) => {
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Deal Dashboard");
  await expect(companies(page)).toHaveCount(4);
};
const showsDeal3 = (page: Page) =>
  expect(page.getByRole("heading", { level: 1 })).toHaveText("Global Logistics Corp");
const showsUnit1 = async (page: Page) =>
  expect(companies(page)).toHaveText(["MediTech Solutions", "Acme Health Systems"]);

for (const [address, final, shows] of [
  [`${SITE}${BASE}`, BASE, showsDashboard],
  [`${SITE}${BASE}/`, BASE, showsDashboard],
  [`${SITE}${BASE}/deals/3`, `${BASE}/deals/3`, showsDeal3],
  [`${SITE}${BASE}?businessUnitId=1`, `${BASE}?businessUnitId=1`, showsUnit1],
  // What the sidebar's links put in the address bar
  [`${SITE}${BASE}/?businessUnitId=1`, `${BASE}?businessUnitId=1`, showsUnit1],
  [`${PROJECT}${BASE}`, BASE, showsDashboard],
  [`${PROJECT}${BASE}/`, `${BASE}/`, showsDashboard],
  [`${PROJECT}${BASE}/deals/3`, `${BASE}/deals/3`, showsDeal3],
  [`${PROJECT}${BASE}?businessUnitId=1`, `${BASE}?businessUnitId=1`, showsUnit1],
  [`${PROJECT}/`, `${BASE}/`, showsDashboard],
  [`${PROJECT}/deals/3`, `${BASE}/deals/3`, showsDeal3],
] as const) {
  test(`${address} opens, and opens again on a refresh`, async ({ page }) => {
    const { origin } = new URL(address);
    expect((await page.goto(address))?.status()).toBe(200);
    await shows(page);
    await expect(page).toHaveURL(origin + final);
    expect((await page.reload())?.status()).toBe(200);
    await shows(page);
    await expect(page).toHaveURL(origin + final);
  });
}

test("the website's trailing slash is redirected once", async ({ request }) => {
  const res = await request.get(`${SITE}${BASE}/`, { maxRedirects: 0 });
  expect([res.status(), res.headers().location]).toEqual([308, BASE]);
});

test("a missing asset is a 404, not the page", async ({ request }) => {
  for (const address of [`${PROJECT}/assets/missing.js`, `${PROJECT}${BASE}/assets/missing.js`, `${SITE}${BASE}/assets/missing.js`]) {
    expect((await request.get(address)).status(), address).toBe(404);
  }
});

for (const origin of [SITE, PROJECT]) {
  test(`Back returns from a deal to the filtered dashboard on ${origin}`, async ({ page }) => {
    await page.goto(`${origin}${BASE}?businessUnitId=1`);
    await page.getByRole("button", { name: "Edit Acme Health Systems" }).click();
    await expect(page).toHaveURL(`${origin}${BASE}/deals/1`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Acme Health Systems");
    await page.goBack();
    await expect(page).toHaveURL(`${origin}${BASE}?businessUnitId=1`);
    await showsUnit1(page);
  });
}
