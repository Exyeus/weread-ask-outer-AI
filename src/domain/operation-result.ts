export type ErrorCode =
  | "EMPTY_SELECTION"
  | "PAGE_CONTEXT_UNAVAILABLE"
  | "CLIPBOARD_WRITE_FAILED"
  | "READING_PROVIDER_UNAUTHORIZED"
  | "READING_PROVIDER_RATE_LIMITED"
  | "READING_PROVIDER_SCHEMA_CHANGED"
  | "MARKDOWN_SERIALIZATION_FAILED"
  | "DOWNLOAD_FAILED"
  | "INVALID_EXTERNAL_AI_URL"
  | "WINDOW_CREATE_FAILED";

export type StepResult =
  | { ok: true; message: string }
  | { ok: false; code: ErrorCode; message: string; retryable: boolean };

export interface AskExternalAiResult {
  prompt: string;
  promptBuilt: StepResult;
  clipboardWritten: StepResult;
  markdownExported: StepResult & { filenames?: string[] };
  externalAiOpened: StepResult;
}

export const success = (message: string): StepResult => ({ ok: true, message });

export const failure = (
  code: ErrorCode,
  message: string,
  retryable = false,
): StepResult => ({ ok: false, code, message, retryable });
