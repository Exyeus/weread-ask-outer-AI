export type WereadWebSessionOperation = "AUTH_STATUS" | "BOOK_READING_DATA";

export interface WereadWebSessionRequest {
  operation: WereadWebSessionOperation;
  bookId?: string;
}

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null;
}

function nonEmptyString(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
}

function endpoint(path: string, params?: Record<string, string>): string {
  const url = new URL(path, window.location.origin);
  for (const [key, value] of Object.entries(params ?? {})) url.searchParams.set(key, value);
  return url.toString();
}

function responseErrorCode(status: number): string | null {
  if (status === 401 || status === 403) return "UNAUTHORIZED";
  if (status === 429) return "RATE_LIMITED";
  if (status < 200 || status >= 300) return "NETWORK_ERROR";
  return null;
}

function requestJsonWithXhr(url: string, init?: RequestInit): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(init?.method ?? "GET", url, true);
    xhr.withCredentials = true;
    xhr.timeout = 15_000;
    xhr.setRequestHeader("Accept", "application/json, text/plain, */*");
    xhr.onload = () => {
      const code = responseErrorCode(xhr.status);
      if (code) {
        reject(new Error(code));
        return;
      }
      try {
        resolve(JSON.parse(xhr.responseText));
      } catch {
        reject(new Error("NETWORK_ERROR"));
      }
    };
    xhr.onerror = () => reject(new Error("NETWORK_ERROR"));
    xhr.ontimeout = () => reject(new Error("NETWORK_ERROR"));
    xhr.send(typeof init?.body === "string" ? init.body : null);
  });
}

async function fetchJson(path: string, init?: RequestInit): Promise<unknown> {
  let lastError: unknown = new Error("NETWORK_ERROR");
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetch(path, {
        credentials: "same-origin",
        headers: { Accept: "application/json, text/plain, */*" },
        ...init,
      });
      const code = responseErrorCode(response.status);
      if (code) throw new Error(code);
      return await response.json();
    } catch (error) {
      const code = error instanceof Error ? error.message : "NETWORK_ERROR";
      if (code === "UNAUTHORIZED" || code === "RATE_LIMITED") throw error;
      lastError = error;
    }
  }
  try {
    return await requestJsonWithXhr(path, init);
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "UNAUTHORIZED" || code === "RATE_LIMITED") throw error;
    const endpointPath = new URL(path).pathname;
    throw new Error(`NETWORK_ERROR:${endpointPath}`, { cause: lastError });
  }
}

async function attemptJson(path: string): Promise<
  { ok: true; data: unknown } | { ok: false; error: unknown }
> {
  try {
    return { ok: true, data: await fetchJson(path) };
  } catch (error) {
    return { ok: false, error };
  }
}

function getJsonLdBookId(): string | null {
  for (const script of document.querySelectorAll<HTMLScriptElement>(
    'script[type="application/ld+json"]',
  )) {
    try {
      const parsed: unknown = JSON.parse(script.textContent ?? "");
      const entries = Array.isArray(parsed) ? parsed : [parsed];
      for (const entry of entries) {
        if (!isRecord(entry) || entry["@type"] !== "Book") continue;
        const bookId = nonEmptyString(entry["@Id"] ?? entry["@id"] ?? entry.bookId);
        if (bookId) return bookId;
      }
    } catch {
      // Ignore unrelated or malformed structured-data blocks.
    }
  }
  return null;
}

function getInitialStateBookId(): string | null {
  const initialState = (window as typeof window & { __INITIAL_STATE__?: unknown })
    .__INITIAL_STATE__;
  if (!isRecord(initialState) || !isRecord(initialState.reader)) return null;
  return nonEmptyString(initialState.reader.bookId);
}

function currentBookIdentity(): { title: string; author: string; infoId: string } {
  const title = document.querySelector('meta[property="og:title"]')?.getAttribute("content")
    ?? document.querySelector(".readerTopBar_title")?.textContent
    ?? "";
  const author = document.querySelector('meta[name="author"]')?.getAttribute("content")
    ?? document.querySelector(".wr_flyleaf_page_bookInfo_author")?.textContent
    ?? "";
  return {
    title: title.trim(),
    author: author.trim(),
    infoId: window.location.pathname.match(/\/reader\/([^/]+)/)?.[1] ?? "",
  };
}

function findNotebookBookId(value: unknown): string | null {
  if (!isRecord(value) || !Array.isArray(value.books)) return null;
  const identity = currentBookIdentity();
  const candidates = value.books.flatMap((item) => {
    if (!isRecord(item) || !isRecord(item.book)) return [];
    const bookId = nonEmptyString(item.book.bookId);
    if (!bookId) return [];
    return [{
      bookId,
      title: nonEmptyString(item.book.title) ?? "",
      author: nonEmptyString(item.book.author) ?? "",
      url: nonEmptyString(item.book.url) ?? "",
    }];
  });
  const urlMatch = identity.infoId
    ? candidates.find((book) => book.url.includes(identity.infoId))
    : undefined;
  if (urlMatch) return urlMatch.bookId;
  const exactMatch = candidates.find((book) =>
    book.title === identity.title
    && (!identity.author || !book.author || book.author === identity.author));
  if (exactMatch) return exactMatch.bookId;
  const titleMatches = candidates.filter((book) => book.title === identity.title);
  return titleMatches.length === 1 ? titleMatches[0]?.bookId ?? null : null;
}

async function resolveApiBookId(readerInfoId: string): Promise<string> {
  const embeddedBookId = getJsonLdBookId() ?? getInitialStateBookId();
  if (embeddedBookId) return embeddedBookId;
  try {
    const notebook = await fetchJson(endpoint("/api/user/notebook"));
    return findNotebookBookId(notebook) ?? readerInfoId;
  } catch {
    return readerInfoId;
  }
}

/** Runs only in weread.qq.com's main world, never in the extension context. */
export async function fetchWereadWebSession(request: WereadWebSessionRequest): Promise<unknown> {
  if (request.operation === "AUTH_STATUS") {
    const result = await fetchJson(endpoint("/api/user/notebook"));
    return { authorized: true, result };
  }
  if (!request.bookId) throw new Error("INVALID_REQUEST");

  const bookId = await resolveApiBookId(request.bookId);
  const [book, bookmarksResult, reviewsResult, progressResult] = await Promise.all([
    fetchJson(endpoint("/web/book/info", { bookId })),
    attemptJson(endpoint("/web/book/bookmarklist", { bookId })),
    attemptJson(endpoint("/web/review/list", {
      bookId,
      listType: "11",
      mine: "1",
      synckey: "0",
    })),
    attemptJson(endpoint("/web/book/getProgress", { bookId })),
  ]);
  if (!bookmarksResult.ok && !reviewsResult.ok) throw bookmarksResult.error;
  return {
    book,
    bookmarks: bookmarksResult.ok ? bookmarksResult.data : { updated: [], chapters: [] },
    reviews: reviewsResult.ok ? reviewsResult.data : { reviews: [] },
    progress: progressResult.ok ? progressResult.data : { book: {} },
    readerUrl: window.location.href,
  };
}
