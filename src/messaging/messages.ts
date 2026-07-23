import { z } from "zod";
import type { AskExternalAiResult } from "../domain/operation-result";
import type { ReaderContextWithSelection } from "../domain/page-context";

const ExtractedFieldSchema = <T extends z.ZodType>(value: T) =>
  z.object({ value: value.nullable(), source: z.string().nullable(), confidence: z.enum(["high", "medium", "low"]) });

export const ReaderPageContextSchema = z.object({
  bookId: ExtractedFieldSchema(z.string()),
  bookTitle: ExtractedFieldSchema(z.string()),
  author: ExtractedFieldSchema(z.string()),
  chapterTitle: ExtractedFieldSchema(z.string()),
  readerUrl: z.string().url(),
  readingProgress: ExtractedFieldSchema(z.number()),
});

export const ReaderContextWithSelectionSchema = z.object({
  context: ReaderPageContextSchema,
  selectionText: z.string(),
  capturedAt: z.string().datetime(),
});

export const GetReaderContextMessageSchema = z.object({ type: z.literal("GET_READER_CONTEXT") });
export const AskExternalAiMessageSchema = z.object({
  type: z.literal("ASK_EXTERNAL_AI"),
  payload: z.object({ selectionText: z.string(), context: ReaderPageContextSchema }),
});
export const GetLatestContextMessageSchema = z.object({ type: z.literal("GET_LATEST_CONTEXT") });
export const WriteClipboardMessageSchema = z.object({
  type: z.literal("WRITE_OFFSCREEN_CLIPBOARD"),
  text: z.string(),
});
export const ToastMessageSchema = z.object({ type: z.literal("WEREAD_BRIDGE_TOAST"), lines: z.array(z.string()) });

export type ExtensionMessage =
  | z.infer<typeof GetReaderContextMessageSchema>
  | z.infer<typeof AskExternalAiMessageSchema>
  | z.infer<typeof GetLatestContextMessageSchema>
  | z.infer<typeof WriteClipboardMessageSchema>;

export type ExtensionMessageResponse<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string; retryable: boolean } };

export function ok<T>(data: T): ExtensionMessageResponse<T> {
  return { ok: true, data };
}

export function messageFailure(code: string, message: string, retryable = false): ExtensionMessageResponse<never> {
  return { ok: false, error: { code, message, retryable } };
}

export type AskResponse = ExtensionMessageResponse<AskExternalAiResult>;
export type ReaderContextResponse = ExtensionMessageResponse<ReaderContextWithSelection>;
