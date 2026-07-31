export type FieldConfidence = "high" | "medium" | "low";

export interface ExtractedField<T> {
  value: T | null;
  source: string | null;
  confidence: FieldConfidence;
}

export interface ReaderPageContext {
  bookId: ExtractedField<string>;
  bookTitle: ExtractedField<string>;
  author: ExtractedField<string>;
  chapterTitle: ExtractedField<string>;
  readerUrl: string;
  readingProgress: ExtractedField<number>;
}

export interface ReaderContextWithSelection {
  context: ReaderPageContext;
  selectionText: string;
  capturedAt: string;
  tabId?: number;
}
