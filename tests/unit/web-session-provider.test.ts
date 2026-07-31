import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchWereadWebSession } from "../../src/adapters/weread/web-session-fetcher";
import { WereadWebSessionProvider, type WereadWebSessionClient } from "../../src/adapters/weread/web-session-provider";

describe("WeRead web-session bridge", () => {
  afterEach(() => {
    document.head.querySelectorAll("[data-test-book-metadata]").forEach((node) => node.remove());
    document.body.innerHTML = "";
    vi.unstubAllGlobals();
  });

  it("fetches only fixed same-origin endpoints without a Cookie header", async () => {
    const calls: Array<{ url: string; init: RequestInit | undefined }> = [];
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      calls.push({ url, init });
      return new Response(JSON.stringify({ books: [] }), { status: 200 });
    });

    await fetchWereadWebSession({ operation: "AUTH_STATUS" });

    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toContain("/api/user/notebook");
    expect(calls[0]?.init?.credentials).toBe("same-origin");
    expect(new Headers(calls[0]?.init?.headers).get("cookie")).toBeNull();
  });

  it("retries a transient same-origin endpoint failure once", async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(new Response("", { status: 502 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ books: [] }), { status: 200 }));
    vi.stubGlobal("fetch", fetch);

    await expect(fetchWereadWebSession({ operation: "AUTH_STATUS" })).resolves.toMatchObject({
      authorized: true,
    });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("falls back to same-origin XHR when the page fetch implementation fails", async () => {
    const fetch = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    class FakeXMLHttpRequest {
      status = 200;
      responseText = JSON.stringify({ books: [] });
      timeout = 0;
      withCredentials = false;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      ontimeout: (() => void) | null = null;
      open = vi.fn();
      setRequestHeader = vi.fn();
      send = vi.fn(() => this.onload?.());
    }
    vi.stubGlobal("fetch", fetch);
    vi.stubGlobal("XMLHttpRequest", FakeXMLHttpRequest);

    await expect(fetchWereadWebSession({ operation: "AUTH_STATUS" })).resolves.toMatchObject({
      authorized: true,
    });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("still returns a bundle when one personal-data endpoint is unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url.includes("/bookmarklist")) throw new TypeError("Failed to fetch");
      if (url.includes("/book/info")) {
        return new Response(JSON.stringify({ bookId: "book-1", title: "系统之美" }), { status: 200 });
      }
      if (url.includes("/review/list")) {
        return new Response(JSON.stringify({ reviews: [] }), { status: 200 });
      }
      return new Response(JSON.stringify({ book: { progress: 0.5 } }), { status: 200 });
    }));
    class FailingXMLHttpRequest {
      status = 0;
      responseText = "";
      timeout = 0;
      withCredentials = false;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      ontimeout: (() => void) | null = null;
      open = vi.fn();
      setRequestHeader = vi.fn();
      send = vi.fn(() => this.onerror?.());
    }
    vi.stubGlobal("XMLHttpRequest", FailingXMLHttpRequest);

    await expect(fetchWereadWebSession({
      operation: "BOOK_READING_DATA",
      bookId: "book-1",
    })).resolves.toMatchObject({
      bookmarks: { updated: [], chapters: [] },
      reviews: { reviews: [] },
      progress: { book: { progress: 0.5 } },
    });
  });

  it("uses the real API bookId embedded in an encoded reader page", async () => {
    const metadata = document.createElement("script");
    metadata.type = "application/ld+json";
    metadata.dataset.testBookMetadata = "true";
    metadata.textContent = JSON.stringify({
      "@type": "Book",
      "@Id": "934365",
      name: "西方哲学史：从古希腊到当下",
    });
    document.head.append(metadata);
    const calls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      calls.push(url);
      if (url.includes("/web/book/info")) {
        return new Response(JSON.stringify({
          bookId: "934365",
          title: "西方哲学史：从古希腊到当下",
        }), { status: 200 });
      }
      if (url.includes("/web/book/bookmarklist")) {
        return new Response(JSON.stringify({ updated: [], chapters: [] }), { status: 200 });
      }
      if (url.includes("/web/review/list")) {
        return new Response(JSON.stringify({ reviews: [] }), { status: 200 });
      }
      return new Response(JSON.stringify({ book: {} }), { status: 200 });
    }));

    await fetchWereadWebSession({
      operation: "BOOK_READING_DATA",
      bookId: "5aa32d705e41dd5aaf9ea31",
    });

    const apiCalls = calls.filter((url) => url.includes("/web/"));
    expect(apiCalls).toHaveLength(4);
    expect(apiCalls.every((url) => new URL(url).searchParams.get("bookId") === "934365"))
      .toBe(true);
    expect(calls.some((url) => url.includes("/api/user/notebook"))).toBe(false);
  });

  it("falls back to obsidian-weread's notebook bookId source", async () => {
    document.body.innerHTML = `
      <meta property="og:title" content="系统之美">
      <div class="wr_flyleaf_page_bookInfo_author">Donella</div>`;
    const calls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      calls.push(url);
      if (url.includes("/api/user/notebook")) {
        return new Response(JSON.stringify({
          books: [{
            book: {
              bookId: "book-1",
              title: "系统之美",
              author: "Donella",
              url: "https://weread.qq.com/web/reader/encoded-id",
            },
          }],
        }), { status: 200 });
      }
      if (url.includes("/web/book/info")) {
        return new Response(JSON.stringify({
          bookId: "book-1",
          title: "系统之美",
          author: "Donella",
        }), { status: 200 });
      }
      if (url.includes("/web/book/bookmarklist")) {
        return new Response(JSON.stringify({ updated: [], chapters: [] }), { status: 200 });
      }
      if (url.includes("/web/review/list")) {
        return new Response(JSON.stringify({ reviews: [] }), { status: 200 });
      }
      return new Response(JSON.stringify({ book: {} }), { status: 200 });
    }));

    await fetchWereadWebSession({
      operation: "BOOK_READING_DATA",
      bookId: "encoded-id",
    });

    expect(calls[0]).toContain("/api/user/notebook");
    expect(calls.filter((url) => url.includes("/web/")).every((url) =>
      new URL(url).searchParams.get("bookId") === "book-1")).toBe(true);
  });

  it("maps validated page-session data into exportable personal reading data", async () => {
    const client: WereadWebSessionClient = {
      request: async (_tabId, operation) => operation === "AUTH_STATUS"
        ? { authorized: true }
        : {
          book: { bookId: "book-1", title: "系统之美", author: "Donella" },
          bookmarks: { updated: [{ bookmarkId: "mark-1", chapterUid: 1, range: "3-8", markText: "系统由结构产生", createTime: 1_700_000_000 }], chapters: [{ chapterUid: 1, title: "第一章" }] },
          reviews: { reviews: [{ review: { reviewId: "review-1", chapterUid: 1, range: "3-8", content: "我的想法" } }] },
          progress: { book: { progress: 0.18 } },
          readerUrl: "https://weread.qq.com/web/reader/book-1",
        },
    };
    const provider = new WereadWebSessionProvider(42, client);

    await expect(provider.getAuthorizationStatus()).resolves.toBe("authorized");
    await expect(provider.getBookReadingData("book-1")).resolves.toMatchObject({
      title: "系统之美",
      readingProgress: 18,
      highlights: [expect.objectContaining({ note: "我的想法", chapterTitle: "第一章" })],
    });
  });

  it("keeps usable personal data when optional endpoints return business errors", async () => {
    const client: WereadWebSessionClient = {
      request: async () => ({
        book: { bookId: "book-1", title: "系统之美", author: "Donella" },
        bookmarks: {
          updated: [{ bookmarkId: "mark-1", chapterUid: 1, markText: "系统由结构产生" }],
          chapters: [{ chapterUid: 1, title: "第一章" }],
        },
        reviews: { errCode: -7, errMsg: "参数格式错误" },
        progress: { errCode: -7, errMsg: "参数格式错误" },
        readerUrl: "https://weread.qq.com/web/reader/book-1",
      }),
    };
    const provider = new WereadWebSessionProvider(42, client);

    await expect(provider.getBookReadingData("book-1")).resolves.toMatchObject({
      readingProgress: null,
      highlights: [expect.objectContaining({ text: "系统由结构产生" })],
      dataWarnings: [
        expect.stringContaining("个人想法未获取"),
        expect.stringContaining("阅读进度未获取"),
      ],
    });
  });

  it("recognizes WeRead's camel-case logged-out response", async () => {
    const client: WereadWebSessionClient = {
      request: async (_tabId, operation) => operation === "AUTH_STATUS"
        ? { authorized: true }
        : {
          book: { errCode: -2010, errMsg: "用户不存在" },
          bookmarks: { errCode: -2010, errMsg: "用户不存在" },
          reviews: { errCode: -2010, errMsg: "用户不存在" },
          progress: { errCode: -2010, errMsg: "用户不存在" },
          readerUrl: "https://weread.qq.com/web/reader/book-1",
        },
    };
    const provider = new WereadWebSessionProvider(42, client);

    await expect(provider.getBookReadingData("book-1")).rejects.toMatchObject({
      kind: "unauthorized",
      message: expect.stringContaining("用户不存在"),
    });
  });

  it("does not report a transport failure as an expired login", async () => {
    const client: WereadWebSessionClient = {
      request: async () => {
        throw new Error("disconnected");
      },
    };
    const provider = new WereadWebSessionProvider(42, client);

    await expect(provider.getAuthorizationStatus()).resolves.toBe("not-configured");
  });
});
