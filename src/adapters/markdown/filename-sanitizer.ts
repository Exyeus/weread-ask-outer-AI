// eslint-disable-next-line no-control-regex -- Windows disallows ASCII control characters in filenames.
const WINDOWS_FORBIDDEN = /[<>:"/\\|?*\u0000-\u001F]/g;
const TRAILING_DOTS_OR_SPACES = /[. ]+$/g;

export function sanitizeFilenamePart(value: string, fallback: string): string {
  const sanitized = value
    .replace(WINDOWS_FORBIDDEN, "-")
    .replace(TRAILING_DOTS_OR_SPACES, "")
    .trim();
  return (sanitized || fallback).slice(0, 120);
}

export function createNotesFilename(author: string | null, title: string, bookId: string): string {
  const safeTitle = sanitizeFilenamePart(title, `WeRead Notes - ${bookId}`);
  if (!author) return `${safeTitle} - WeRead Notes.md`;
  return `${sanitizeFilenamePart(author, "Unknown Author")} - ${safeTitle} - WeRead Notes.md`;
}
