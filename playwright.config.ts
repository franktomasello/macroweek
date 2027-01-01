import { defineConfig, devices } from "@playwright/test";

const CI = !!process.env.CI;
const url = "http://localhost:3000";
// The phone this app is designed for.
const viewport = { width: 390, height: 844 };

export default defineConfig({
  testDir: "e2e",
  forbidOnly: CI,
  reporter: CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: url },
  // webkit is the closest stand-in for iOS Safari.
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], viewport } },
    { name: "webkit", use: { ...devices["Desktop Safari"], viewport } },
  ],
  // Always a production build: dev mode has its own overlay and timing.
  webServer: {
    command: "npm run build && npm run start",
    url,
    reuseExistingServer: !CI,
    timeout: 180_000,
  },
});
