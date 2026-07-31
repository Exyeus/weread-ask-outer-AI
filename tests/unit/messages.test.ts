import { describe, expect, it } from "vitest";
import {
  MainWorldWereadSessionRequestSchema,
  SelectionTextUpdateMessageSchema,
} from "../../src/messaging/messages";

describe("SelectionTextUpdateMessageSchema", () => {
  it("accepts non-empty transient selections only", () => {
    expect(
      SelectionTextUpdateMessageSchema.safeParse({
        type: "WEREAD_SELECTION_TEXT_UPDATE",
        selectionText: "选中的文字",
      }).success,
    ).toBe(true);
    expect(
      SelectionTextUpdateMessageSchema.safeParse({
        type: "WEREAD_SELECTION_TEXT_UPDATE",
        selectionText: "",
      }).success,
    ).toBe(false);
  });
});

describe("MainWorldWereadSessionRequestSchema", () => {
  it("accepts the exact page-bridge request shape", () => {
    expect(
      MainWorldWereadSessionRequestSchema.safeParse({
        type: "WEREAD_WEB_SESSION_REQUEST",
        source: "weread-bridge-content",
        requestId: "11ec12b8-0905-433d-9905-de83c14868da",
        operation: "BOOK_READING_DATA",
        bookId: "book-1",
      }).success,
    ).toBe(true);
    expect(
      MainWorldWereadSessionRequestSchema.safeParse({
        source: "weread-bridge-content",
        requestId: "11ec12b8-0905-433d-9905-de83c14868da",
        operation: "BOOK_READING_DATA",
        bookId: "book-1",
      }).success,
    ).toBe(false);
  });
});
