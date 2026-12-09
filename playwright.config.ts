import { defineConfig } from "@playwright/test";

const DEV_PORT = 5199;
const PREVIEW_PORT = 5198;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  projects: [
    {
      name: "dev",
      testIgnore: "**/preview.spec.ts",
      use: { browserName: "chromium", baseURL: `http://127.0.0.1:${DEV_PORT}` },
    },
    {
      name: "preview",
      testMatch: "**/preview.spec.ts",
      use: {
        browserName: "chromium",
        baseURL: `http://127.0.0.1:${PREVIEW_PORT}`,
      },
    },
  ],
  webServer: [
    {
      command: `npm run dev:stub -- --port ${DEV_PORT} --strictPort`,
      url: `http://127.0.0.1:${DEV_PORT}`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `npm run preview:stub -- --port ${PREVIEW_PORT} --strictPort`,
      url: `http://127.0.0.1:${PREVIEW_PORT}`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
