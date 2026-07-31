import type { BookReadingData, ReadingHighlight } from "../../domain/book";

function escapeYaml(value: string): string {
  return value.replaceAll('"', '\\"');
}

function sortHighlights(highlights: ReadingHighlight[]): ReadingHighlight[] {
  // Providers expose highlights in the book's chapter order. Preserve that order
  // and only sort notes inside each chapter, where timestamps are comparable.
  const chapterOrder = new Map<string, number>();
  for (const highlight of highlights) {
    const chapter = highlight.chapterTitle ?? "未分类";
    if (!chapterOrder.has(chapter)) chapterOrder.set(chapter, chapterOrder.size);
  }
  return [...highlights].sort((left, right) => {
    const leftChapterNumber = getChapterNumber(left.chapterTitle);
    const rightChapterNumber = getChapterNumber(right.chapterTitle);
    if (leftChapterNumber !== null && rightChapterNumber !== null && leftChapterNumber !== rightChapterNumber) {
      return leftChapterNumber - rightChapterNumber;
    }
    const chapter =
      (chapterOrder.get(left.chapterTitle ?? "未分类") ?? 0) -
      (chapterOrder.get(right.chapterTitle ?? "未分类") ?? 0);
    if (chapter !== 0) return chapter;
    return (left.createdAt ?? "").localeCompare(right.createdAt ?? "");
  });
}

function getChapterNumber(chapterTitle: string | null): number | null {
  const match = chapterTitle?.match(/^第([0-9一二三四五六七八九十百]+)章/);
  if (!match?.[1]) return null;
  if (/^\d+$/.test(match[1])) return Number(match[1]);
  const digits: Record<string, number> = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 百: 100 };
  let result = 0;
  let current = 0;
  for (const character of match[1]) {
    const value = digits[character];
    if (!value) return null;
    if (value >= 10) {
      result += (current || 1) * value;
      current = 0;
    } else {
      current = value;
    }
  }
  return result + current;
}

export function exportBookReadingData(data: BookReadingData, exportedAt = new Date().toISOString()): string {
  const progress = data.readingProgress === null ? "" : String(data.readingProgress);
  const lines = [
    "---",
    `title: "${escapeYaml(data.title)}"`,
    `author: "${escapeYaml(data.author ?? "未知")}"`,
    'source: "WeRead"',
    `book_id: "${escapeYaml(data.id)}"`,
    `exported_at: "${exportedAt}"`,
    `reading_progress: ${progress}`,
    "---",
    "",
    `# ${data.title || "微信读书资料"}`,
    "",
    "## 阅读信息",
    "",
    `- 作者：${data.author ?? "未知"}`,
    `- 阅读进度：${progress ? `${progress}%` : "未知"}`,
    `- 来源：${data.sourceUrl ?? "微信读书"}`,
  ];

  if (data.dataWarnings?.length) {
    lines.push(
      "",
      "## 数据完整性提示",
      "",
      ...data.dataWarnings.map((warning) => `> ${warning}`),
    );
  }

  let currentChapter: string | null = null;
  for (const highlight of sortHighlights(data.highlights)) {
    const chapter = highlight.chapterTitle ?? "未分类";
    if (chapter !== currentChapter) {
      lines.push("", `## ${chapter}`);
      currentChapter = chapter;
    }
    lines.push("", "### 划线", "", ...highlight.text.split("\n").map((line) => `> ${line}`));
    if (highlight.location) lines.push("", `- 位置：${highlight.location}`);
    if (highlight.createdAt) lines.push(`- 划线时间：${highlight.createdAt}`);
    if (highlight.note) lines.push("", "#### 我的想法", "", highlight.note);
  }

  if (data.highlights.length === 0) lines.push("", "_暂无个人划线或笔记。_");
  return `${lines.join("\n")}\n`;
}
