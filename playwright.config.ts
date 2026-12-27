import { defineConfig, devices } from "@playwright/test";

// The port must match site_url in supabase/config.jsonc, which email links use.
export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: "http://localhost:3000", trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: process.env.CI ? "npm start" : "npm run build && npm start",
    url: "http://localhost:3000",
    // Locally, an already running `npm run dev` is used instead of a new build.
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
