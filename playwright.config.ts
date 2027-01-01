import { defineConfig, devices } from "@playwright/test";

import { existsSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
if (!process.env.TEST_DATABASE_URL) throw new Error("Set TEST_DATABASE_URL to an empty SQL Server database whose name ends in _test.");

const PORT = 3100;
// TEST_PLESK_PACKAGE=<folder with the unpacked package> tests that package instead of the normal build.
const plesk = process.env.TEST_PLESK_PACKAGE;
const start = plesk ? `node tests/plesk-server.mjs "${plesk}" ${PORT}` : `npx next start -p ${PORT}`;
const baseURL = `http://localhost:${PORT}`;
// A hardware GPU speeds up the 3D tests; CI falls back to software rendering.
const gl = { channel: "chromium", launchOptions: { args: process.env.CI ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : ["--ignore-gpu-blocklist"] } };

export default defineConfig({
  testDir: "tests",
  outputDir: "test-results",
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: 4,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }], ["json", { outputFile: "test-results/results.json" }]],
  use: { baseURL, trace: "retain-on-failure", screenshot: "only-on-failure", locale: "en-IN" },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    { name: "desktop", testMatch: /(storefront|viewer|admin|api|quality|database)\.spec\.ts/, dependencies: ["setup"], use: { ...devices["Desktop Chrome"], ...gl, viewport: { width: 1440, height: 900 } } },
    { name: "mobile", testMatch: /(storefront|viewer|quality)\.spec\.ts/, dependencies: ["setup"], use: { ...devices["Pixel 7"], ...gl } },
    // Changes the name and colours of the whole site, so it runs after everything else.
    { name: "branding", testMatch: /branding\.spec\.ts/, dependencies: ["desktop", "mobile"], use: { ...devices["Desktop Chrome"], ...gl, viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: `npx tsx tests/prepare.ts && ${start}`,
    url: `${baseURL}/api/cart`,
    timeout: 120_000,
    reuseExistingServer: false,
    env: {
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? "", UPLOAD_DIR: ".data/test/uploads", STORAGE_DRIVER: "local", SITE_URL: baseURL,
      ADMIN_EMAIL: "owner@test.example", ADMIN_PASSWORD: "test-only-password", ORDER_RATE_LIMIT: "1000",
    },
  },
});
