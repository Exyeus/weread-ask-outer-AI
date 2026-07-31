import { describe, expect, it } from "vitest";
import { createNotesFilename } from "../../src/adapters/markdown/filename-sanitizer";
import { exportBookReadingData } from "../../src/adapters/markdown/markdown-exporter";

describe("Markdown exporter", () => {
  it("uses stable ordering and safe Windows filenames", () => {
    const markdown = exportBookReadingData({
      id: "b-1",
      title: "系统:之美?",
      author: "A/B",
      sourceUrl: null,
      readingProgress: 18,
      dataWarnings: ["个人想法未获取：参数格式错误"],
      highlights: [
        { id: "later", chapterTitle: "第二章", text: "后", location: null, createdAt: "2026-07-21T10:00:00Z", note: null },
        { id: "first", chapterTitle: "第一章", text: "前", location: null, createdAt: "2026-07-20T10:00:00Z", note: "想法" },
      ],
    }, "2026-07-23T00:00:00.000Z");
    expect(markdown.indexOf("## 第一章")).toBeLessThan(markdown.indexOf("## 第二章"));
    expect(markdown).toContain("> 前");
    expect(markdown).toContain("## 数据完整性提示");
    expect(markdown).toContain("> 个人想法未获取：参数格式错误");
    expect(createNotesFilename("A/B", "系统:之美?", "b-1")).toBe("A-B - 系统-之美- - WeRead Notes.md");
  });
});
