import { defineConfig, devices } from "@playwright/test";
import type { TestOptions } from "./fixtures/test.ts";

const isCI = Boolean(process.env.CI);

const iPhone15 = {
  ...devices["iPhone 15"],
  browserName: "chromium" as const,
};

export default defineConfig<TestOptions>({
  testDir: "./tests",
  globalSetup: "./global-setup.ts",
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  workers: isCI ? 2 : undefined,
  reporter: isCI
    ? [["list"], ["github"], ["html", { open: "never" }]]
    : [["list"], ["html", { open: "never" }]],
  use: {
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    locale: "en-US",
    timezoneId: "Europe/Sofia",
  },
  projects: [
    {
      name: "api",
      testMatch: /api\/.*\.spec\.ts$/,
    },
    {
      name: "mobile-web-light",
      testMatch: /(mobile|docs)\/.*\.spec\.ts$/,
      use: { ...iPhone15, colorScheme: "light", app: "mobile" },
    },
    {
      name: "mobile-web-dark",
      testMatch: /(mobile|docs)\/.*\.spec\.ts$/,
      use: { ...iPhone15, colorScheme: "dark", app: "mobile" },
    },
    {
      name: "web-app",
      testMatch: /(web|cross)\/.*\.spec\.ts$/,
      use: { ...devices["Desktop Chrome"], app: "web" },
    },
  ],
});
