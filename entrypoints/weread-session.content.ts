import { fetchWereadWebSession, type WereadWebSessionRequest } from "../src/adapters/weread/web-session-fetcher";
import { captureWereadSelectionText } from "../src/adapters/weread/main-world-selection-capture";
import { MainWorldSelectionCaptureRequestSchema, MainWorldWereadSessionRequestSchema } from "../src/messaging/messages";

type MainWorldRequest = WereadWebSessionRequest & {
  type: "WEREAD_WEB_SESSION_REQUEST";
  source: "weread-bridge-content";
  requestId: string;
};

function errorCode(error: unknown): string {
  const message = error instanceof Error ? error.message : "NETWORK_ERROR";
  return ["UNAUTHORIZED", "RATE_LIMITED", "INVALID_REQUEST"].includes(message)
    ? message
    : "NETWORK_ERROR";
}

function errorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  const endpoint = message.startsWith("NETWORK_ERROR:") ? message.slice("NETWORK_ERROR:".length) : "";
  return endpoint ? `微信读书接口请求失败：${endpoint}` : "微信读书网页请求失败。";
}

export default defineContentScript({
  matches: ["https://weread.qq.com/*"],
  allFrames: true,
  world: "MAIN",
  runAt: "document_idle",
  main() {
    window.addEventListener("message", (event: MessageEvent<MainWorldRequest>) => {
      if (event.source !== window || event.origin !== window.location.origin || event.data?.source !== "weread-bridge-content") return;
      const captureRequest = MainWorldSelectionCaptureRequestSchema.safeParse(event.data);
      if (captureRequest.success) {
        void captureWereadSelectionText(document, window)
          .then((selectionText) => window.postMessage({ source: "weread-bridge-main", requestId: captureRequest.data.requestId, ok: true, data: { selectionText } }, window.location.origin))
          .catch(() => window.postMessage({ source: "weread-bridge-main", requestId: captureRequest.data.requestId, ok: false, error: { code: "SELECTION_UNAVAILABLE", message: "无法读取微信读书选区。" } }, window.location.origin));
        return;
      }
      const request = MainWorldWereadSessionRequestSchema.safeParse(event.data);
      if (!request.success) return;
      void fetchWereadWebSession(request.data)
        .then((data) => window.postMessage({ source: "weread-bridge-main", requestId: request.data.requestId, ok: true, data }, window.location.origin))
        .catch((error: unknown) => window.postMessage({ source: "weread-bridge-main", requestId: request.data.requestId, ok: false, error: { code: errorCode(error), message: errorMessage(error) } }, window.location.origin));
    });
  },
});
