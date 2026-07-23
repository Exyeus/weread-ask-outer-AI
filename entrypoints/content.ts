import { extractPageContext } from "../src/adapters/weread/page-context-extractor";
import { GetReaderContextMessageSchema, messageFailure, ok, ToastMessageSchema } from "../src/messaging/messages";

export default defineContentScript({
  matches: ["https://weread.qq.com/*"],
  runAt: "document_idle",
  main() {
    browser.runtime.onMessage.addListener((message: unknown) => {
      const toastMessage = ToastMessageSchema.safeParse(message);
      if (toastMessage.success) {
        const toast = document.createElement("div");
        toast.setAttribute("role", "status");
        toast.textContent = toastMessage.data.lines.join("\n");
        Object.assign(toast.style, {
          position: "fixed",
          right: "24px",
          bottom: "24px",
          zIndex: "2147483647",
          whiteSpace: "pre-line",
          maxWidth: "360px",
          padding: "12px 16px",
          borderRadius: "8px",
          background: "#1f2937",
          color: "#fff",
          boxShadow: "0 8px 24px rgb(0 0 0 / 20%)",
        });
        document.body.append(toast);
        window.setTimeout(() => toast.remove(), 5500);
        return;
      }
      if (!GetReaderContextMessageSchema.safeParse(message).success) return;
      try {
        return Promise.resolve(
          ok({
            context: extractPageContext(document, location),
            selectionText: window.getSelection()?.toString().trim() ?? "",
            capturedAt: new Date().toISOString(),
          }),
        );
      } catch {
        return Promise.resolve(messageFailure("PAGE_CONTEXT_UNAVAILABLE", "无法读取当前阅读页面。", true));
      }
    });
  },
});
