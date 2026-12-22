import { defineConfig, devices } from "@playwright/test";
import { DEMO_PORT, SITE_PORT } from "./e2e/support/ports";

const demoUrl = `http://127.0.0.1:${DEMO_PORT}`;

// Run `npm run build:demo` first: these tests open the built files, as visitors do
export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  workers: 2,
  use: {
    ...devices["Desktop Chrome"],
    channel: "chrome", // The installed browser, so there is nothing to download
    baseURL: demoUrl,
    trace: "retain-on-failure",
  },
  webServer: {
    command: "tsx e2e/support/hosting.ts",
    url: `http://127.0.0.1:${SITE_PORT}/apps/dealcatalyst`,
    reuseExistingServer: false,
  },
});
