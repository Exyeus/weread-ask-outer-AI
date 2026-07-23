export const WEREAD_SELECTORS = {
  bookTitle: [
    '[data-testid="book-title"]',
    '[data-book-title]',
    '.readerTopBar_title',
    'meta[property="og:title"]',
  ],
  author: ['[data-testid="book-author"]', '[data-book-author]', 'meta[name="author"]'],
  chapterTitle: [
    '[data-testid="chapter-title"]',
    '[data-chapter-title]',
    '.readerChapterContent_container h2',
  ],
  readingProgress: ['[data-testid="reading-progress"]', '[data-reading-progress]'],
} as const;
