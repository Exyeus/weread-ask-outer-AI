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
  tabId: z.number().int().nonnegative().optional(),
});

export const GetReaderContextMessageSchema = z.object({ type: z.literal("GET_READER_CONTEXT") });
export const AskExternalAiMessageSchema = z.object({
  type: z.literal("ASK_EXTERNAL_AI"),
  payload: z.object({ selectionText: z.string(), context: ReaderPageContextSchema, tabId: z.number().int().nonnegative().optional(), templateId: z.string().min(1).optional() }),
});
export const SelectionTextUpdateMessageSchema = z.object({
  type: z.literal("WEREAD_SELECTION_TEXT_UPDATE"),
  selectionText: z.string().min(1),
});
export const ContextUpdatedMessageSchema = z.object({
  type: z.literal("WEREAD_BRIDGE_CONTEXT_UPDATED"),
  context: ReaderContextWithSelectionSchema,
});
export const GenerateReadingMarkdownMessageSchema = z.object({
  type: z.literal("GENERATE_READING_MARKDOWN"),
  payload: z.object({ bookId: z.string().min(1), tabId: z.number().int().nonnegative().optional() }),
});
export const GetLatestContextMessageSchema = z.object({ type: z.literal("GET_LATEST_CONTEXT") });
export const WriteClipboardMessageSchema = z.object({
  type: z.literal("WRITE_OFFSCREEN_CLIPBOARD"),
  text: z.string(),
});
export const ToastMessageSchema = z.object({ type: z.literal("WEREAD_BRIDGE_TOAST"), lines: z.array(z.string()) });
export const WereadSessionRequestMessageSchema = z.object({
  type: z.literal("WEREAD_WEB_SESSION_REQUEST"),
  operation: z.enum(["AUTH_STATUS", "BOOK_READING_DATA"]),
  bookId: z.string().optional(),
});
export const MainWorldWereadSessionRequestSchema = WereadSessionRequestMessageSchema.extend({
  source: z.literal("weread-bridge-content"),
  requestId: z.string().uuid(),
});
export const MainWorldSelectionCaptureRequestSchema = z.object({
  source: z.literal("weread-bridge-content"),
  requestId: z.string().uuid(),
  operation: z.literal("CAPTURE_SELECTION"),
});
export const MainWorldWereadSessionResponseSchema = z.discriminatedUnion("ok", [
  z.object({ source: z.literal("weread-bridge-main"), requestId: z.string().uuid(), ok: z.literal(true), data: z.unknown() }),
  z.object({ source: z.literal("weread-bridge-main"), requestId: z.string().uuid(), ok: z.literal(false), error: z.object({ code: z.string(), message: z.string() }) }),
]);

export type ExtensionMessage =
  | z.infer<typeof GetReaderContextMessageSchema>
  | z.infer<typeof AskExternalAiMessageSchema>
  | z.infer<typeof SelectionTextUpdateMessageSchema>
  | z.infer<typeof GenerateReadingMarkdownMessageSchema>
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
