import type { BookReadingData, BookSummary } from "../domain/book";

export type AuthorizationStatus = "not-configured" | "authorized" | "expired";

export interface ReadingDataProvider {
  getAuthorizationStatus(): Promise<AuthorizationStatus>;
  listBooks(): Promise<BookSummary[]>;
  getBookReadingData(bookId: string): Promise<BookReadingData>;
}
