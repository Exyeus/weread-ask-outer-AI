import { describe, expect, it, vi } from "vitest";
import { prepareReadingMarkdown } from "../../src/application/export-reading-data";
import { WereadWebSessionError } from "../../src/adapters/weread/web-session-provider";

describe("prepareReadingMarkdown", () => {
  it("reads book data without a separate authorization preflight", async () => {
    const getAuthorizationStatus = vi.fn(async () => "expired" as const);

    const result = await prepareReadingMarkdown("book-1", {
      readingData: {
        getAuthorizationStatus,
        listBooks: async () => [],
        getBookReadingData: async () => ({
          id: "book-1",
          title: "系统之美",
          author: "Donella",
          sourceUrl: "https://weread.qq.com/web/reader/book-1",
          readingProgress: 18,
          highlights: [],
        }),
      },
    });

    expect(result.ok).toBe(true);
    expect(getAuthorizationStatus).not.toHaveBeenCalled();
  });

  it("keeps login, page-connection, and API failures distinct", async () => {
    const makeProvider = (kind: "unauthorized" | "network" | "disconnected") => ({
      getAuthorizationStatus: async () => "authorized" as const,
      listBooks: async () => [],
      getBookReadingData: async () => {
        throw new WereadWebSessionError(kind, "failed");
      },
    });

    await expect(prepareReadingMarkdown("book-1", {
      readingData: makeProvider("unauthorized"),
    })).resolves.toMatchObject({
      ok: false,
      message: "微信读书网页未登录或登录已过期。",
    });
    await expect(prepareReadingMarkdown("book-1", {
      readingData: makeProvider("network"),
    })).resolves.toMatchObject({
      ok: false,
      message: "failed 请稍后重试。",
    });
    await expect(prepareReadingMarkdown("book-1", {
      readingData: makeProvider("disconnected"),
    })).resolves.toMatchObject({
      ok: false,
      message: "无法连接当前微信读书阅读页，请刷新阅读页后重试。",
    });
  });
});
