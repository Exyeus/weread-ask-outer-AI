import { createNotesFilename } from "../adapters/markdown/filename-sanitizer";
import { exportBookReadingData } from "../adapters/markdown/markdown-exporter";
import { failure, success, type StepResult } from "../domain/operation-result";
import type { DownloadPort } from "../ports/download-port";
import type { ReadingDataProvider } from "../ports/reading-data-provider";

export async function exportReadingData(
  bookId: string | null,
  deps: { readingData: ReadingDataProvider; downloads: DownloadPort },
): Promise<StepResult & { filenames?: string[] }> {
  if (!bookId) return failure("PAGE_CONTEXT_UNAVAILABLE", "无法识别当前书籍，未导出阅读资料。");
  try {
    const status = await deps.readingData.getAuthorizationStatus();
    if (status !== "authorized") {
      return failure("READING_PROVIDER_UNAUTHORIZED", "阅读资料授权不可用，未导出。", true);
    }
    const data = await deps.readingData.getBookReadingData(bookId);
    const filename = createNotesFilename(data.author, data.title, data.id);
    await deps.downloads.download({
      filename,
      mimeType: "text/markdown;charset=utf-8",
      content: exportBookReadingData(data),
    });
    return { ...success(`阅读资料已导出：${filename}`), filenames: [filename] };
  } catch {
    return failure("DOWNLOAD_FAILED", "阅读资料导出失败，但其他操作仍会继续。", true);
  }
}
