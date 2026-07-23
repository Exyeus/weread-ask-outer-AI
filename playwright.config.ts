import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30_000,
  // Chromium's modern headless mode supports extension loading and keeps this
  // smoke test runnable on CI hosts without an X server.
  use: { headless: true },
  reporter: "list",
});
