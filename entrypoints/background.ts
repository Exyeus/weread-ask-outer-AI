import { ChromeClipboardAdapter } from "../src/adapters/chrome/chrome-clipboard-adapter";
import { ChromeDownloadAdapter } from "../src/adapters/chrome/chrome-download-adapter";
import { ChromeSettingsRepository } from "../src/adapters/chrome/chrome-settings-repository";
import { ChromeWindowAdapter } from "../src/adapters/chrome/chrome-window-adapter";
import { OfficialWereadProvider } from "../src/adapters/weread/official-provider";
import { askExternalAi } from "../src/application/ask-external-ai";
import type { ReaderContextWithSelection } from "../src/domain/page-context";
import { AskExternalAiMessageSchema, GetLatestContextMessageSchema, messageFailure, ok } from "../src/messaging/messages";
import { getLastContext, saveLastContext } from "../src/shared/last-context";

const MENU_ID = "ask-external-ai";

function dependencies() {
  return {
    clipboard: new ChromeClipboardAdapter(),
    downloads: new ChromeDownloadAdapter(),
    windowManager: new ChromeWindowAdapter(),
    settings: new ChromeSettingsRepository(),
    readingData: new OfficialWereadProvider(),
  };
}

function showToast(tabId: number, lines: string[]): void {
  void browser.tabs.sendMessage(tabId, { type: "WEREAD_BRIDGE_TOAST", lines }).catch(() => undefined);
}

async function handleAsk(context: ReaderContextWithSelection, tabId?: number) {
  await saveLastContext(context);
  const result = await askExternalAi(context, dependencies());
  if (tabId !== undefined) {
    showToast(
      tabId,
      [result.clipboardWritten, result.markdownExported, result.externalAiOpened].map((step) => step.message),
    );
  }
  return result;
}

export default defineBackground(() => {
  browser.contextMenus.removeAll().then(() => {
    browser.contextMenus.create({
      id: MENU_ID,
      title: "询问外部 AI",
      contexts: ["selection"],
      documentUrlPatterns: ["https://weread.qq.com/*"],
    });
  });

  browser.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId !== MENU_ID || !tab?.id) return;
    void browser.sidePanel.open({ tabId: tab.id }).catch(() => undefined);
    void browser.tabs
      .sendMessage(tab.id, { type: "GET_READER_CONTEXT" })
      .then(async (response) => {
        if (!response?.ok) throw new Error("Page context unavailable");
        const context = response.data as ReaderContextWithSelection;
        context.selectionText = info.selectionText?.trim() || context.selectionText;
        await handleAsk(context, tab.id);
      })
      .catch(() => showToast(tab.id!, ["无法读取当前阅读页面，请刷新后重试。"]));
  });

  browser.runtime.onMessage.addListener((message: unknown) => {
    const latest = GetLatestContextMessageSchema.safeParse(message);
    if (latest.success) return getLastContext().then((context) => ok(context));

    const ask = AskExternalAiMessageSchema.safeParse(message);
    if (ask.success) {
      return handleAsk(
        {
          context: ask.data.payload.context,
          selectionText: ask.data.payload.selectionText,
          capturedAt: new Date().toISOString(),
        },
      ).then(ok);
    }
    return Promise.resolve(messageFailure("UNKNOWN_MESSAGE", "不支持的扩展消息。"));
  });
});
