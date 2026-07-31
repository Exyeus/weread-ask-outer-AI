export interface BookSummary {
  id: string;
  title: string;
  author: string | null;
  sourceUrl: string | null;
  readingProgress: number | null;
}

export interface ReadingHighlight {
  id: string;
  chapterTitle: string | null;
  text: string;
  location: string | null;
  createdAt: string | null;
  note: string | null;
}

export interface BookReadingData extends BookSummary {
  highlights: ReadingHighlight[];
  dataWarnings?: string[];
}
