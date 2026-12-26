import { defineConfig } from "@playwright/test";
import { STUB_ORIGIN, STUB_PREFIX } from "./stub/partnerStub.ts";

const APP_PORT = 4173;
const APP_URL = `http://127.0.0.1:${APP_PORT}/my-game/`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: Boolean(process.env["CI"]),
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    browserName: "chromium",
    baseURL: APP_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  webServer: [
    {
      command: `npm run preview -- --port ${APP_PORT} --strictPort`,
      url: APP_URL,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: "node stub/server.ts",
      url: `${STUB_ORIGIN}${STUB_PREFIX}/__control`,
      reuseExistingServer: false,
      timeout: 30_000,
    },
  ],
});
