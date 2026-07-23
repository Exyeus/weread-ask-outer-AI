import type { ReaderPageContext } from "./page-context";

export const TEMPLATE_VARIABLES = [
  "selection",
  "bookTitle",
  "author",
  "chapterTitle",
  "readerUrl",
  "readingProgress",
  "exportedMarkdownFilename",
  "timestamp",
] as const;

export type TemplateVariable = (typeof TEMPLATE_VARIABLES)[number];

export interface PromptTemplate {
  id: string;
  name: string;
  content: string;
}

export interface PromptContext {
  selection: string;
  bookTitle: string;
  author: string;
  chapterTitle: string;
  readerUrl: string;
  readingProgress: string;
  exportedMarkdownFilename: string;
  timestamp: string;
}

const variablePattern = /{{\s*([a-zA-Z]+)\s*}}/g;

export function renderPrompt(template: string, values: PromptContext): string {
  return template.replace(variablePattern, (match, name: string) => {
    if (TEMPLATE_VARIABLES.includes(name as TemplateVariable)) {
      return values[name as TemplateVariable];
    }

    return match;
  });
}

export function createPromptContext(
  selection: string,
  context: ReaderPageContext,
  exportedMarkdownFilename = "",
  timestamp = new Date().toISOString(),
): PromptContext {
  return {
    selection,
    bookTitle: context.bookTitle.value ?? "未知",
    author: context.author.value ?? "未知",
    chapterTitle: context.chapterTitle.value ?? "未知",
    readerUrl: context.readerUrl,
    readingProgress:
      context.readingProgress.value === null
        ? ""
        : `${context.readingProgress.value}%`,
    exportedMarkdownFilename,
    timestamp,
  };
}
