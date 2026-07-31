import { z } from "zod";
import type { BookReadingData, BookSummary, ReadingHighlight } from "../../domain/book";
import type { AuthorizationStatus, ReadingDataProvider } from "../../ports/reading-data-provider";

const ErrorResponseSchema = z.object({
  errcode: z.number().optional(),
  errCode: z.number().optional(),
  errmsg: z.string().optional(),
  errMsg: z.string().optional(),
});
const BookInfoSchema = ErrorResponseSchema.extend({ bookId: z.string(), title: z.string(), author: z.string().optional() });
const BookmarkListSchema = ErrorResponseSchema.extend({
  updated: z.array(z.object({ bookmarkId: z.string(), chapterUid: z.number().nullable().optional(), range: z.string().nullable().optional(), markText: z.string(), createTime: z.number().nullable().optional() })).default([]),
  chapters: z.array(z.object({ chapterUid: z.number(), chapterIdx: z.number().optional(), title: z.string() })).default([]),
});
const ReviewListSchema = ErrorResponseSchema.extend({
  reviews: z.array(z.object({ review: z.object({ reviewId: z.string(), chapterUid: z.number().nullable().optional(), range: z.string().nullable().optional(), content: z.string().optional(), abstract: z.string().optional(), contextAbstract: z.string().optional(), createTime: z.number().nullable().optional() }) })).default([]),
});
const ProgressSchema = ErrorResponseSchema.extend({ book: z.object({ progress: z.number().nullable().optional() }).optional() });
const WebSessionBundleSchema = z.object({ book: BookInfoSchema, bookmarks: BookmarkListSchema, reviews: ReviewListSchema, progress: ProgressSchema, readerUrl: z.string().url() });
const WebSessionBundleEnvelopeSchema = z.object({
  book: z.unknown(),
  bookmarks: z.unknown(),
  reviews: z.unknown(),
  progress: z.unknown(),
  readerUrl: z.string().url(),
});
const AuthStatusSchema = z.object({ authorized: z.literal(true) });

export class WereadWebSessionError extends Error {
  constructor(readonly kind: "unauthorized" | "rate-limited" | "schema" | "network" | "disconnected", message: string) { super(message); }
}

export interface WereadWebSessionClient {
  request(tabId: number, operation: "AUTH_STATUS", bookId?: undefined): Promise<unknown>;
  request(tabId: number, operation: "BOOK_READING_DATA", bookId: string): Promise<unknown>;
}

const asIsoDate = (seconds: number | null | undefined): string | null => seconds === null || seconds === undefined ? null : new Date(seconds * 1_000).toISOString();
const normalizeProgress = (value: number | null | undefined): number | null => value === null || value === undefined || !Number.isFinite(value) ? null : Math.round(Math.min(100, Math.max(0, value <= 1 ? value * 100 : value)));
const UNAUTHORIZED_ERROR_CODES = new Set([-2010, -2012]);

function getResponseError(value: unknown): { code: number; message: string } | null {
  const parsed = ErrorResponseSchema.safeParse(value);
  if (!parsed.success) return null;
  const code = parsed.data.errCode ?? parsed.data.errcode;
  if (code === undefined || code === 0) return null;
  return {
    code,
    message: parsed.data.errMsg ?? parsed.data.errmsg ?? "微信读书请求失败。",
  };
}

function sessionError(
  error: { code: number; message: string },
  endpoint: string,
): WereadWebSessionError {
  return new WereadWebSessionError(
    UNAUTHORIZED_ERROR_CODES.has(error.code) ? "unauthorized" : "network",
    `${error.message}（${endpoint}，错误码 ${error.code}）`,
  );
}

function warning(
  label: string,
  error: { code: number; message: string },
  endpoint: string,
): string {
  return `${label}未获取：${error.message}（${endpoint}，错误码 ${error.code}）`;
}

/** Uses the already logged-in WeRead tab; no Cookie or credential reaches the extension. */
export class WereadWebSessionProvider implements ReadingDataProvider {
  constructor(private readonly tabId: number | undefined, private readonly client: WereadWebSessionClient) {}

  async getAuthorizationStatus(): Promise<AuthorizationStatus> {
    if (this.tabId === undefined) return "not-configured";
    try {
      const result = AuthStatusSchema.safeParse(await this.client.request(this.tabId, "AUTH_STATUS"));
      return result.success ? "authorized" : "expired";
    } catch (error) {
      if (error instanceof WereadWebSessionError && error.kind === "unauthorized") return "expired";
      return "not-configured";
    }
  }

  async listBooks(): Promise<BookSummary[]> { return []; }

  async getBookReadingData(bookId: string): Promise<BookReadingData> {
    if (this.tabId === undefined) throw new WereadWebSessionError("unauthorized", "未找到已登录的微信读书标签页。");
    const raw = await this.client.request(this.tabId, "BOOK_READING_DATA", bookId);
    const envelope = WebSessionBundleEnvelopeSchema.safeParse(raw);
    if (!envelope.success) throw new WereadWebSessionError("schema", "微信读书响应格式已变化。");

    const bookError = getResponseError(envelope.data.book);
    if (bookError) throw sessionError(bookError, "/web/book/info");
    const bookmarksError = getResponseError(envelope.data.bookmarks);
    const reviewsError = getResponseError(envelope.data.reviews);
    const progressError = getResponseError(envelope.data.progress);
    if (bookmarksError && reviewsError) {
      const preferred = [bookmarksError, reviewsError].find((error) =>
        UNAUTHORIZED_ERROR_CODES.has(error.code)) ?? bookmarksError;
      throw sessionError(preferred, "划线与想法接口");
    }

    const bundle = WebSessionBundleSchema.safeParse({
      ...envelope.data,
      bookmarks: bookmarksError ? { updated: [], chapters: [] } : envelope.data.bookmarks,
      reviews: reviewsError ? { reviews: [] } : envelope.data.reviews,
      progress: progressError ? { book: {} } : envelope.data.progress,
    });
    if (!bundle.success) throw new WereadWebSessionError("schema", "微信读书响应格式已变化。");

    const dataWarnings = [
      bookmarksError ? warning("个人划线", bookmarksError, "/web/book/bookmarklist") : null,
      reviewsError ? warning("个人想法", reviewsError, "/web/review/list") : null,
      progressError ? warning("阅读进度", progressError, "/web/book/getProgress") : null,
    ].filter((item): item is string => item !== null);
    const chapterTitles = new Map(bundle.data.bookmarks.chapters.map((chapter) => [chapter.chapterUid, chapter.title]));
    const notes = new Map(bundle.data.reviews.reviews.map(({ review }) => [`${review.chapterUid ?? ""}:${review.range ?? ""}`, review]));
    const highlights: ReadingHighlight[] = bundle.data.bookmarks.updated.map((bookmark) => {
      const key = `${bookmark.chapterUid ?? ""}:${bookmark.range ?? ""}`;
      const note = notes.get(key);
      notes.delete(key);
      return { id: bookmark.bookmarkId, chapterTitle: bookmark.chapterUid === undefined || bookmark.chapterUid === null ? null : chapterTitles.get(bookmark.chapterUid) ?? null, text: bookmark.markText, location: bookmark.range ?? null, createdAt: asIsoDate(bookmark.createTime), note: note?.content?.trim() || null };
    });
    for (const review of notes.values()) {
      highlights.push({ id: review.reviewId, chapterTitle: review.chapterUid === undefined || review.chapterUid === null ? null : chapterTitles.get(review.chapterUid) ?? null, text: review.abstract?.trim() || review.contextAbstract?.trim() || "（独立想法）", location: review.range ?? null, createdAt: asIsoDate(review.createTime), note: review.content?.trim() || null });
    }
    return {
      id: bundle.data.book.bookId,
      title: bundle.data.book.title,
      author: bundle.data.book.author ?? null,
      sourceUrl: bundle.data.readerUrl,
      readingProgress: normalizeProgress(bundle.data.progress.book?.progress),
      highlights,
      dataWarnings,
    };
  }
}
