import type { BookReadingData, BookSummary } from "../../domain/book";
import type { AuthorizationStatus, ReadingDataProvider } from "../../ports/reading-data-provider";

/**
 * Deliberately contains no guessed endpoint or credential handling. Replace this
 * adapter only after WeRead documents a supported personal-reading-data API.
 */
export class OfficialWereadProvider implements ReadingDataProvider {
  async getAuthorizationStatus(): Promise<AuthorizationStatus> {
    return "not-configured";
  }

  async listBooks(): Promise<BookSummary[]> {
    throw new Error("Official WeRead reading-data provider is not configured");
  }

  async getBookReadingData(): Promise<BookReadingData> {
    throw new Error("Official WeRead reading-data provider is not configured");
  }
}
