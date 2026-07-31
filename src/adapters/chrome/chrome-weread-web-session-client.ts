import { WereadWebSessionError, type WereadWebSessionClient } from "../weread/web-session-provider";

type SessionResponse =
  | { ok: true; data: unknown }
  | { ok: false; error: { code: string; message: string } };

async function getCandidateTabIds(preferredTabId: number, bookId?: string): Promise<number[]> {
  const candidates = [preferredTabId];
  try {
    const tabs = await browser.tabs.query({ url: "https://weread.qq.com/web/reader/*" });
    const encodedBookId = bookId ? encodeURIComponent(bookId) : "";
    tabs.sort((left, right) => {
      const leftMatches = encodedBookId && left.url?.includes(`/reader/${encodedBookId}`) ? 1 : 0;
      const rightMatches = encodedBookId && right.url?.includes(`/reader/${encodedBookId}`) ? 1 : 0;
      return rightMatches - leftMatches;
    });
    for (const tab of tabs) {
      if (tab.id !== undefined && !candidates.includes(tab.id)) candidates.push(tab.id);
    }
  } catch {
    // The preferred tab can still be used if tab discovery is unavailable.
  }
  return candidates;
}

export class ChromeWereadWebSessionClient implements WereadWebSessionClient {
  async request(tabId: number, operation: "AUTH_STATUS" | "BOOK_READING_DATA", bookId?: string): Promise<unknown> {
    let response: SessionResponse | undefined;
    for (const candidateTabId of await getCandidateTabIds(tabId, bookId)) {
      try {
        response = await browser.tabs.sendMessage(candidateTabId, {
          type: "WEREAD_WEB_SESSION_REQUEST",
          operation,
          bookId,
        }) as SessionResponse | undefined;
        if (response) break;
      } catch {
        // A stored tab ID becomes stale after a tab is closed or a browser
        // session is restored. Continue with another matching reader tab.
      }
    }
    if (!response) throw new WereadWebSessionError("disconnected", "无法连接微信读书页面，请刷新页面后重试。");
    if (response.ok) return response.data;
    const kind = response.error.code === "UNAUTHORIZED" ? "unauthorized" : response.error.code === "RATE_LIMITED" ? "rate-limited" : response.error.code === "SCHEMA" ? "schema" : "network";
    throw new WereadWebSessionError(kind, response.error.message);
  }
}
