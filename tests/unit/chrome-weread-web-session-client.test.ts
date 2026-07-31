import { afterEach, describe, expect, it, vi } from "vitest";
import { ChromeWereadWebSessionClient } from "../../src/adapters/chrome/chrome-weread-web-session-client";

describe("ChromeWereadWebSessionClient", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("falls back from a stale stored tab to the matching open reader tab", async () => {
    const sendMessage = vi.fn(async (tabId: number) => {
      if (tabId === 7) throw new Error("No receiver");
      return { ok: true, data: { book: "data" } };
    });
    vi.stubGlobal("browser", {
      tabs: {
        query: vi.fn(async () => [
          { id: 42, url: "https://weread.qq.com/web/reader/book-1" },
          { id: 43, url: "https://weread.qq.com/web/reader/another-book" },
        ]),
        sendMessage,
      },
    });

    await expect(
      new ChromeWereadWebSessionClient().request(7, "BOOK_READING_DATA", "book-1"),
    ).resolves.toEqual({ book: "data" });
    expect(sendMessage.mock.calls.map(([tabId]) => tabId)).toEqual([7, 42]);
  });

  it("reports a disconnected reader separately from an API network failure", async () => {
    vi.stubGlobal("browser", {
      tabs: {
        query: vi.fn(async () => []),
        sendMessage: vi.fn(async () => {
          throw new Error("No receiver");
        }),
      },
    });

    await expect(
      new ChromeWereadWebSessionClient().request(7, "BOOK_READING_DATA", "book-1"),
    ).rejects.toMatchObject({ kind: "disconnected" });
  });
});
