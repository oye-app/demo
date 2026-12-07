import { defineConfig, devices } from "@playwright/test";

const remoteBaseURL = process.env["E2E_BASE_URL"]?.trim();
const localBaseURL = "http://127.0.0.1:4173";
const baseURL = remoteBaseURL || localBaseURL;

export default defineConfig({
  testDir: "./e2e",
  timeout: 45_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 1,
  reporter: [["list"]],
  use: {
    baseURL,
    ...(process.env["CI"] ? {} : { channel: "chrome" }),
    headless: true,
    trace: "retain-on-failure",
  },
  ...(remoteBaseURL
    ? {}
    : {
        webServer: {
          command: "npx vite dev --host 127.0.0.1 --port 4173",
          url: localBaseURL,
          reuseExistingServer: !process.env["CI"],
          timeout: 60_000,
        },
      }),
  projects: [
    {
      name: "desktop-chrome",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: "mobile-chrome",
      use: {
        ...devices["Pixel 7"],
        viewport: { width: 390, height: 844 },
      },
    },
  ],
});
