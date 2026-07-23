import { describe, expect, it } from "vitest";
import { extractPageContext } from "../../src/adapters/weread/page-context-extractor";

describe("WeRead page context contract", () => {
  it("prefers stable data attributes from the local fixture", () => {
    document.body.innerHTML = `<main data-testid="reader"><span data-testid="book-title">系统之美</span><span data-book-author>Donella H. Meadows</span><h2 data-testid="chapter-title">系统基础</h2><span data-testid="reading-progress">18%</span></main>`;
    const context = extractPageContext(document, { href: "https://weread.qq.com/web/reader/book-42" });
    expect(context.bookTitle).toMatchObject({ value: "系统之美", confidence: "high" });
    expect(context.bookId.value).toBe("book-42");
    expect(context.readingProgress.value).toBe(18);
  });
});
