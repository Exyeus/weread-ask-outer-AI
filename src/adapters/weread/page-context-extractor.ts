import type { ExtractedField, ReaderPageContext } from "../../domain/page-context";
import { WEREAD_SELECTORS } from "./selectors";

function emptyField<T>(): ExtractedField<T> {
  return { value: null, source: null, confidence: "low" };
}

function textField(document: Document, selectors: readonly string[]): ExtractedField<string> {
  for (const selector of selectors) {
    const element = document.querySelector(selector);
    const value = element?.getAttribute("content") ?? element?.textContent;
    if (value?.trim()) {
      return { value: value.trim(), source: selector, confidence: "high" };
    }
  }
  return emptyField();
}

function getBookId(url: URL): ExtractedField<string> {
  const queryId = url.searchParams.get("bookId") ?? url.searchParams.get("book_id");
  if (queryId) return { value: queryId, source: "url.query", confidence: "medium" };
  const match = url.pathname.match(/(?:reader|book)\/([\w-]+)/);
  return match
    ? { value: match[1] ?? null, source: "url.path", confidence: "medium" }
    : emptyField();
}

function getProgress(document: Document): ExtractedField<number> {
  const raw = textField(document, WEREAD_SELECTORS.readingProgress);
  if (!raw.value) return emptyField();
  const parsed = Number.parseFloat(raw.value.replace("%", ""));
  return Number.isFinite(parsed)
    ? { value: parsed, source: raw.source, confidence: raw.confidence }
    : emptyField();
}

export function extractPageContext(
  document: Document,
  location: Pick<Location, "href">,
): ReaderPageContext {
  const url = new URL(location.href);
  return {
    bookId: getBookId(url),
    bookTitle: textField(document, WEREAD_SELECTORS.bookTitle),
    author: textField(document, WEREAD_SELECTORS.author),
    chapterTitle: textField(document, WEREAD_SELECTORS.chapterTitle),
    readerUrl: url.toString(),
    readingProgress: getProgress(document),
  };
}
