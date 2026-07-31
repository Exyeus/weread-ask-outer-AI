export const WEREAD_SELECTORS = {
  bookTitle: [
    '[data-testid="book-title"]',
    '[data-book-title]',
    '.readerTopBar_title',
    'meta[property="og:title"]',
  ],
  author: [
    '[data-testid="book-author"]',
    '[data-book-author]',
    '.wr_flyleaf_page_bookInfo_author',
    '.readerCatalog_bookInfo_author',
    'meta[name="author"]',
  ],
  chapterTitle: [
    '[data-testid="chapter-title"]',
    '[data-chapter-title]',
    '.readerChapterContent_container h2',
  ],
  readingProgress: ['[data-testid="reading-progress"]', '[data-reading-progress]'],
} as const;

// These are based on the selection toolbar rendered by the current WeRead web reader.
// Keep them separate from page-context selectors because the toolbar is transient.
export const WEREAD_SELECTION_TOOLBAR_SELECTOR = '[data-wr-role="selectionToolbar"]';
export const WEREAD_SELECTION_TOOLBAR_ITEMS_SELECTOR =
  '[data-wr-role="selectionToolbar"] .reader_toolbar_itemContainer';
export const WEREAD_BRIDGE_TOOLBAR_ACTION_SELECTOR =
  '[data-weread-bridge-action="ask-external-ai"]';
export const WEREAD_NATIVE_COPY_ACTION_SELECTOR =
  '[data-wr-role="selectionToolbar"] button.toolbarItem.wr_copy';
