import { chromium, expect, test } from "@playwright/test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

declare const chrome: {
  storage: {
    local: {
      get(key: string): Promise<{
        lastReaderContext?: { selectionText?: string };
      }>;
    };
  };
};

test("loads the MV3 extension and its side panel page", async () => {
  const extensionPath = path.resolve(".output/chrome-mv3");
  const userDataDir = mkdtempSync(path.join(tmpdir(), "weread-bridge-e2e-"));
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
    rmSync(userDataDir, { recursive: true, force: true });
  }
});

test("handles two consecutive WeRead toolbar selections", async () => {
  const extensionPath = path.resolve(".output/chrome-mv3");
  const userDataDir = mkdtempSync(path.join(tmpdir(), "weread-bridge-e2e-"));
  const context = await chromium.launchPersistentContext(userDataDir, {
    channel: "chromium",
    headless: true,
    args: [
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
    ],
  });

  try {
    await context.route("https://chatgpt.com/**", (route) =>
      route.fulfill({ contentType: "text/html", body: "<title>ChatGPT fixture</title>" }));
    await context.route("https://weread.qq.com/**", (route) => {
      const requestUrl = new URL(route.request().url());
      const path = requestUrl.pathname;
      if (path === "/web/book/info") {
        return route.fulfill({
          json: requestUrl.searchParams.get("bookId") === "book-1"
            ? { bookId: "book-1", title: "连续选择测试", author: "测试作者" }
            : { errCode: -2003, errMsg: "参数格式错误" },
        });
      }
      if (path === "/web/book/bookmarklist") {
        return route.fulfill({
          json: {
            updated: [{ bookmarkId: "mark-1", chapterUid: 1, markText: "测试划线" }],
            chapters: [{ chapterUid: 1, title: "测试章节" }],
          },
        });
      }
      if (path === "/web/review/list") {
        return route.fulfill({ json: { errCode: -7, errMsg: "参数格式错误" } });
      }
      if (path === "/web/book/getProgress") {
        return route.fulfill({ json: { errCode: -7, errMsg: "参数格式错误" } });
      }
      return route.fulfill({
        contentType: "text/html",
        body: `<!doctype html>
          <meta charset="utf-8">
          <meta property="og:title" content="连续选择测试">
          <meta name="author" content="测试作者">
          <script type="application/ld+json">
            {"@type":"Book","@Id":"book-1","name":"连续选择测试"}
          </script>
          <div class="readerChapterContent_container"><h2>测试章节</h2></div>
          <div data-wr-role="selectionToolbar">
            <div class="reader_toolbar_itemContainer">
              <button class="toolbarItem wr_copy"><span class="toolbarItem_text">复制</span></button>
            </div>
          </div>
          <script>
            const selections = ["第一次选区", "第二次选区"];
            let index = 0;
            document.querySelector(".wr_copy").addEventListener("click", () => {
              const input = document.createElement("textarea");
              input.value = selections[index++] || "";
              document.body.append(input);
              input.select();
              document.execCommand("copy");
              input.remove();
            });
          </script>`,
      });
    });

    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
    const extensionId = new URL(worker.url()).host;
    const extensionPage = await context.newPage();
    await extensionPage.goto(`chrome-extension://${extensionId}/sidepanel.html`);
    const readerPage = await context.newPage();
    await readerPage.goto("https://weread.qq.com/web/reader/encoded-e2e-id");

    const externalAi = readerPage.locator('[data-weread-bridge-action="ask-external-ai"]');
    await expect(externalAi).toBeVisible();
    await externalAi.click();
    await expect.poll(() => extensionPage.evaluate(async () => {
      const stored = await chrome.storage.local.get("lastReaderContext");
      return stored.lastReaderContext?.selectionText;
    })).toBe("第一次选区");

    await externalAi.click();
    await expect.poll(() => extensionPage.evaluate(async () => {
      const stored = await chrome.storage.local.get("lastReaderContext");
      return stored.lastReaderContext?.selectionText;
    })).toBe("第二次选区");
    await expect(readerPage.getByRole("status").filter({
      hasText: "无法读取当前阅读页面",
    })).toHaveCount(0);

    await extensionPage.getByRole("button", { name: "准备 Markdown 文件" }).click();
    const markdownFile = extensionPage.locator("a.markdown-file");
    await expect(markdownFile).toContainText("连续选择测试");
    expect(decodeURIComponent(await markdownFile.getAttribute("href") ?? "")).toContain(
      "个人想法未获取：参数格式错误",
    );
  } finally {
    await context.close();
    rmSync(userDataDir, { recursive: true, force: true });
  }
});
