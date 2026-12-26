import { copyFileSync } from "node:fs";
import { join } from "node:path";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { partnerStub } from "./stub/partnerStub.ts";

function pagesFallback(): Plugin {
  let outDir = "dist";
  return {
    name: "pages-fallback",
    apply: "build",
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      copyFileSync(join(outDir, "index.html"), join(outDir, "404.html"));
    },
  };
}

export default defineConfig(({ mode }) => ({
  base: "/my-game/",
  plugins: [
    react(),
    pagesFallback(),
    ...(mode === "stub" ? [partnerStub()] : []),
  ],
  server: {
    host: "127.0.0.1",
    watch: { ignored: ["**/.vs/**"] },
  },
  preview: { host: "127.0.0.1" },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
  },
}));
