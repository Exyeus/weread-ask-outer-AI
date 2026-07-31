import { createNotesFilename } from "../adapters/markdown/filename-sanitizer";
import { exportBookReadingData } from "../adapters/markdown/markdown-exporter";
import { WereadWebSessionError } from "../adapters/weread/web-session-provider";
import { failure, success, type StepResult } from "../domain/operation-result";
import type { DownloadPort } from "../ports/download-port";
import type { ReadingDataProvider } from "../ports/reading-data-provider";

export type ReadingMarkdownResult =
  | { ok: true; filename: string; content: string }
  | { ok: false; message: string; retryable?: boolean };

export async function prepareReadingMarkdown(
  bookId: string | null,
  deps: { readingData: ReadingDataProvider },
): Promise<ReadingMarkdownResult> {
  if (!bookId) return { ok: false, message: "无法识别当前书籍，未生成阅读资料。" };
  try {
    // Read the requested book data directly. A separate auth probe can fail
    // independently of these endpoints and used to turn every transport error
    // into a misleading "login expired" result.
    const data = await deps.readingData.getBookReadingData(bookId);
    return {
      ok: true,
      filename: createNotesFilename(data.author, data.title, data.id),
      content: exportBookReadingData(data),
    };
  } catch (error) {
    if (error instanceof WereadWebSessionError) {
      if (error.kind === "unauthorized") return { ok: false, message: "微信读书网页未登录或登录已过期。", retryable: true };
      if (error.kind === "schema") return { ok: false, message: "微信读书数据格式已变化，未生成阅读资料。", retryable: true };
      if (error.kind === "rate-limited") return { ok: false, message: "微信读书请求过于频繁，请稍后重试。", retryable: true };
      if (error.kind === "disconnected") return { ok: false, message: "无法连接当前微信读书阅读页，请刷新阅读页后重试。", retryable: true };
      if (error.kind === "network") return { ok: false, message: `${error.message} 请稍后重试。`, retryable: true };
    }
    return { ok: false, message: "阅读资料生成失败，请稍后重试。", retryable: true };
  }
}

export async function exportReadingData(
  bookId: string | null,
  deps: { readingData: ReadingDataProvider; downloads: DownloadPort },
): Promise<StepResult & { filenames?: string[] }> {
  const prepared = await prepareReadingMarkdown(bookId, deps);
  if (!prepared.ok) return failure("DOWNLOAD_FAILED", prepared.message, prepared.retryable);
  await deps.downloads.download({
    filename: prepared.filename,
    mimeType: "text/markdown;charset=utf-8",
    content: prepared.content,
  });
  return { ...success(`阅读资料已导出：${prepared.filename}`), filenames: [prepared.filename] };
}
