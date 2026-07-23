import type { BookReadingData, BookSummary } from "../../domain/book";
import type { AuthorizationStatus, ReadingDataProvider } from "../../ports/reading-data-provider";

const fixtureBook: BookReadingData = {
  id: "fixture-thinking-in-systems",
  title: "系统之美",
  author: "Donella H. Meadows",
  sourceUrl: "https://weread.qq.com/web/reader/fixture-thinking-in-systems",
  readingProgress: 18,
  highlights: [
    {
      id: "fixture-1",
      chapterTitle: "第二章 系统大观园",
      text: "系统的行为由它的结构产生。",
      location: "双存量系统",
      createdAt: "2026-07-20T10:31:00+08:00",
      note: "这让我想到生产者—消费者模型。",
    },
  ],
};

export class FixtureReadingDataProvider implements ReadingDataProvider {
  async getAuthorizationStatus(): Promise<AuthorizationStatus> {
    return "authorized";
  }

  async listBooks(): Promise<BookSummary[]> {
    return [{
      id: fixtureBook.id,
      title: fixtureBook.title,
      author: fixtureBook.author,
      sourceUrl: fixtureBook.sourceUrl,
      readingProgress: fixtureBook.readingProgress,
    }];
  }

  async getBookReadingData(bookId: string): Promise<BookReadingData> {
    if (bookId !== fixtureBook.id) {
      return { ...fixtureBook, id: bookId, highlights: [] };
    }
    return structuredClone(fixtureBook);
  }
}
