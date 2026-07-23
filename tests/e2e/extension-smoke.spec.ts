import { chromium, expect, test } from "@playwright/test";
import path from "node:path";

test("loads the MV3 extension and its side panel page", async () => {
  const extensionPath = path.resolve(".output/chrome-mv3");
  const userDataDir = path.resolve(".e2e-profile");
  const context = await chromium.launchPersistentContext(userDataDir, {
    channel: "chromium",
    headless: true,
    args: [
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
    ],
  });

  try {
    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
    const extensionId = new URL(worker.url()).host;
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
    await expect(page.getByRole("heading", { name: "WeRead External AI Bridge" })).toBeVisible();
  } finally {
    await context.close();
  }
});
