import { defineConfig } from "@playwright/test";

/**
 * The onboarding test runs against a real dev server with preview mode on and
 * no live site URL, which is the same shape as the hosted preview.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: "http://127.0.0.1:3100",
    viewport: { width: 390, height: 844 },
  },
  projects: [
    {
      name: "mobile-chromium",
      use: { browserName: "chromium", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
  ],
  webServer: {
    command: "npm run dev -- --port 3100 --hostname 127.0.0.1",
    url: "http://127.0.0.1:3100",
    reuseExistingServer: true,
    timeout: 180_000,
    env: {
      DEMO_MODE: "true",
      NEXT_PUBLIC_SITE_URL: "http://127.0.0.1:3100",
      SESSION_SECRET: "onboarding-test-secret-000000000000",
    },
  },
});
