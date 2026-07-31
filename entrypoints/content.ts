import { extractPageContext } from "../src/adapters/weread/page-context-extractor";
import { installSelectionToolbarAction } from "../src/adapters/weread/selection-toolbar-action";
import { GetReaderContextMessageSchema, MainWorldWereadSessionResponseSchema, messageFailure, ok, ToastMessageSchema, WereadSessionRequestMessageSchema } from "../src/messaging/messages";

type PageOperation = "AUTH_STATUS" | "BOOK_READING_DATA" | "CAPTURE_SELECTION";
type PageOperationResponse = { ok: true; data: unknown } | { ok: false; error: { code: string; message: string } };

function requestWereadPageOperation(operation: PageOperation, bookId?: string): Promise<PageOperationResponse> {
  const requestId = crypto.randomUUID();
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => finish({ ok: false, error: { code: "NETWORK", message: "微信读书页面响应超时。" } }), 15_000);
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== window.location.origin || event.data?.source !== "weread-bridge-main" || event.data?.requestId !== requestId) return;
      const response = MainWorldWereadSessionResponseSchema.safeParse(event.data);
      if (!response.success) return;
      finish(response.data.ok ? { ok: true, data: response.data.data } : { ok: false, error: response.data.error });
    };
    const finish = (value: PageOperationResponse) => {
      window.clearTimeout(timer);
      window.removeEventListener("message", onMessage);
      resolve(value);
    };
    window.addEventListener("message", onMessage);
    window.postMessage({
      type: "WEREAD_WEB_SESSION_REQUEST",
      source: "weread-bridge-content",
      requestId,
      operation,
      bookId,
    }, window.location.origin);
  });
}

export default defineContentScript({
  matches: ["https://weread.qq.com/*"],
  runAt: "document_idle",
  main() {
    let lastPageContext: ReturnType<typeof extractPageContext> | null = null;

    function readPageContext(): ReturnType<typeof extractPageContext> {
      try {
        const context = extractPageContext(document, location);
        lastPageContext = context;
        return context;
      } catch (error) {
        // WeRead may replace parts of the reader DOM while handling its native
        // Copy action. Keep the last context from this frame as a fallback.
        if (lastPageContext) return lastPageContext;
        throw error;
      }
    }

    function showToast(lines: string[]): void {
      const toast = document.createElement("div");
      toast.setAttribute("role", "status");
      toast.textContent = lines.join("\n");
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
    }

    let lastReportedSelection = "";
    const rememberSelection = () => {
      const text = window.getSelection()?.toString().trim();
      if (!text || text === lastReportedSelection) return;
      lastReportedSelection = text;
      // This is only a fallback for normal DOM selections. WeRead's custom
      // character selection is captured through its native Copy action below.
      void browser.runtime
        .sendMessage({ type: "WEREAD_SELECTION_TEXT_UPDATE", selectionText: text })
        .catch(() => undefined);
    };
    document.addEventListener("selectionchange", rememberSelection);
    document.addEventListener("pointerup", rememberSelection, true);
    document.addEventListener("keyup", rememberSelection, true);

    installSelectionToolbarAction(document, () => {
      let context: ReturnType<typeof extractPageContext>;
      try {
        // Capture this before invoking WeRead's native Copy action. That action
        // can dismiss and recreate the transient reader toolbar/page subtree.
        context = readPageContext();
      } catch {
        showToast(["无法读取当前阅读页面，请刷新后重试。"]);
        return;
      }

      const text = window.getSelection()?.toString().trim() || "";
      const submit = (selectionText: string) => {
        if (!selectionText) {
          showToast(["无法读取微信读书的选中文本，请重新选择后重试。"]);
          return;
        }

        try {
          const response = browser.runtime.sendMessage({
            type: "ASK_EXTERNAL_AI",
            payload: { selectionText, context },
          });
          void response
            .then((result) => {
              if (!result?.ok) showToast([result?.error?.message ?? "无法处理所选文本，请重试。"]);
            })
            .catch(() => showToast(["无法处理所选文本，请刷新页面后重试。"]));
        } catch {
          showToast(["扩展连接已失效，请重新加载扩展并刷新微信读书页面。"]);
        }
      };
      if (text) {
        submit(text);
        return;
      }
      void requestWereadPageOperation("CAPTURE_SELECTION").then((response) => {
        const selectionText = response.ok && typeof response.data === "object" && response.data !== null && "selectionText" in response.data && typeof response.data.selectionText === "string"
          ? response.data.selectionText
          : "";
        submit(selectionText);
      });
    });

    browser.runtime.onMessage.addListener((message: unknown) => {
      const toastMessage = ToastMessageSchema.safeParse(message);
      if (toastMessage.success) {
        showToast(toastMessage.data.lines);
        return;
      }
      const sessionRequest = WereadSessionRequestMessageSchema.safeParse(message);
      if (sessionRequest.success) return requestWereadPageOperation(sessionRequest.data.operation, sessionRequest.data.bookId);
      if (!GetReaderContextMessageSchema.safeParse(message).success) return;
      try {
        return Promise.resolve(
          ok({
            context: readPageContext(),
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
