import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./frontend/tests",
  fullyParallel: false,
  workers: 1,
  timeout: 90000,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:" + (process.env.FUELTRACE_UI_PORT ?? "5173"),
    channel: process.platform === "win32" ? "msedge" : undefined,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 1100 } } },
    {
      name: "mobile",
      use: {
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: {
    command: "npm run dev",
    url: "http://127.0.0.1:" + (process.env.FUELTRACE_UI_PORT ?? "5173"),
    reuseExistingServer: true,
  },
});
