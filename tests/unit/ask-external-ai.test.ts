import { describe, expect, it } from "vitest";
import { askExternalAi } from "../../src/application/ask-external-ai";
import type { ReaderContextWithSelection } from "../../src/domain/page-context";
import { DEFAULT_SETTINGS } from "../../src/settings/defaults";

const input: ReaderContextWithSelection = {
  selectionText: "系统的行为由结构产生。",
  capturedAt: "2026-07-23T00:00:00.000Z",
  context: {
    bookId: { value: "fixture-thinking-in-systems", source: "fixture", confidence: "high" },
    bookTitle: { value: "系统之美", source: "fixture", confidence: "high" },
    author: { value: "Donella", source: "fixture", confidence: "high" },
    chapterTitle: { value: "第二章", source: "fixture", confidence: "high" },
    readerUrl: "https://weread.qq.com/web/reader/fixture-thinking-in-systems",
    readingProgress: { value: 18, source: "fixture", confidence: "high" },
  },
};

describe("askExternalAi", () => {
  it("opens the AI window without automatically downloading Markdown", async () => {
    let copied = "";
    const result = await askExternalAi(input, {
      clipboard: { writeText: async (text) => { copied = text; } },
      downloads: { download: async () => { throw new Error("disk"); } },
      windowManager: { openOrFocus: async () => ({ reused: false }) },
      settings: { get: async () => ({ ...DEFAULT_SETTINGS, exportEnabled: true }), save: async () => undefined },
      readingData: {
        getAuthorizationStatus: async () => "authorized",
        listBooks: async () => [],
        getBookReadingData: async () => ({ id: "book", title: "书", author: null, sourceUrl: null, readingProgress: null, highlights: [] }),
      },
    });
    expect(result.clipboardWritten.ok).toBe(true);
    expect(result.markdownExported.ok).toBe(true);
    expect(result.markdownExported.message).toContain("侧栏");
    expect(result.externalAiOpened.ok).toBe(true);
    expect(copied).toContain(input.selectionText);
  });
});
