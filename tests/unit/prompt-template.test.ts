import { describe, expect, it } from "vitest";
import { createPromptContext, renderPrompt } from "../../src/domain/prompt-template";
import type { ReaderPageContext } from "../../src/domain/page-context";

const context: ReaderPageContext = {
  bookId: { value: "book-1", source: "url", confidence: "medium" },
  bookTitle: { value: "系统之美", source: "fixture", confidence: "high" },
  author: { value: "Donella H. Meadows", source: "fixture", confidence: "high" },
  chapterTitle: { value: "系统基础", source: "fixture", confidence: "high" },
  readerUrl: "https://weread.qq.com/web/reader/book-1",
  readingProgress: { value: 18, source: "fixture", confidence: "high" },
};

describe("renderPrompt", () => {
  it("renders known variables without leaking undefined", () => {
    const prompt = renderPrompt(
      "《{{bookTitle}}》 {{selection}} {{readingProgress}} {{unknown}}",
      createPromptContext("系统的行为由结构产生。", context),
    );
    expect(prompt).toContain("《系统之美》");
    expect(prompt).toContain("系统的行为由结构产生。");
    expect(prompt).toContain("18%");
    expect(prompt).toContain("{{unknown}}");
    expect(prompt).not.toContain("undefined");
  });
});
