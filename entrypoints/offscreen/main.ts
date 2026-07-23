import { WriteClipboardMessageSchema } from "../../src/messaging/messages";

browser.runtime.onMessage.addListener((message: unknown) => {
  const parsed = WriteClipboardMessageSchema.safeParse(message);
  if (!parsed.success) return;
  return navigator.clipboard.writeText(parsed.data.text);
});
