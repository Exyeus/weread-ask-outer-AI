import { ChromeClipboardAdapter } from "../src/adapters/chrome/chrome-clipboard-adapter";
import { ChromeDownloadAdapter } from "../src/adapters/chrome/chrome-download-adapter";
import { ChromeSettingsRepository } from "../src/adapters/chrome/chrome-settings-repository";
import { ChromeWindowAdapter } from "../src/adapters/chrome/chrome-window-adapter";
import { ChromeWereadWebSessionClient } from "../src/adapters/chrome/chrome-weread-web-session-client";
import { WereadWebSessionProvider } from "../src/adapters/weread/web-session-provider";
import { askExternalAi } from "../src/application/ask-external-ai";
import { prepareReadingMarkdown } from "../src/application/export-reading-data";
import type { ReaderContextWithSelection } from "../src/domain/page-context";
import { AskExternalAiMessageSchema, GenerateReadingMarkdownMessageSchema, GetLatestContextMessageSchema, messageFailure, ok, SelectionTextUpdateMessageSchema } from "../src/messaging/messages";
import { getLastContext, saveLastContext } from "../src/shared/last-context";

const MENU_ID = "ask-external-ai";
const SELECTION_TTL_MS = 30_000;
const recentSelectionByTab = new Map<number, { text: string; expiresAt: number }>();

function takeRecentSelection(tabId: number | undefined): string {
  if (tabId === undefined) return "";
  const selection = recentSelectionByTab.get(tabId);
  if (!selection || selection.expiresAt < Date.now()) {
    recentSelectionByTab.delete(tabId);
    return "";
  }
  recentSelectionByTab.delete(tabId);
  return selection.text;
}

function dependencies(tabId?: number) {
  return {
    clipboard: new ChromeClipboardAdapter(),
    downloads: new ChromeDownloadAdapter(),
    windowManager: new ChromeWindowAdapter(),
    settings: new ChromeSettingsRepository(),
    readingData: new WereadWebSessionProvider(tabId, new ChromeWereadWebSessionClient()),
  };
}

function showToast(tabId: number, lines: string[]): void {
  void browser.tabs.sendMessage(tabId, { type: "WEREAD_BRIDGE_TOAST", lines }).catch(() => undefined);
}

async function handleAsk(context: ReaderContextWithSelection, tabId?: number, templateId?: string) {
  await saveLastContext(context);
  void browser.runtime.sendMessage({ type: "WEREAD_BRIDGE_CONTEXT_UPDATED", context }).catch(() => undefined);
  const result = await askExternalAi(context, dependencies(context.tabId), templateId);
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
      contexts: ["page", "selection"],
      documentUrlPatterns: ["https://weread.qq.com/*"],
    });
  });

  browser.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId !== MENU_ID || !tab?.id) return;
    void browser.sidePanel.open({ tabId: tab.id }).catch(() => undefined);
    void (async () => {
      let response;
      try {
        // The isolated reader script is top-frame only, so this cannot be
        // answered nondeterministically by an unrelated WeRead iframe.
        response = await browser.tabs.sendMessage(tab.id!, { type: "GET_READER_CONTEXT" });
      } catch {
        showToast(tab.id!, ["无法读取当前阅读页面，请刷新后重试。"]);
        return;
      }
      if (!response?.ok) {
        showToast(tab.id!, ["无法读取当前阅读页面，请刷新后重试。"]);
        return;
      }

      const received = response.data as ReaderContextWithSelection;
      const context: ReaderContextWithSelection = {
        ...received,
        tabId: tab.id,
        selectionText: info.selectionText?.trim() || received.selectionText,
      };
      try {
        await handleAsk(context, tab.id);
      } catch {
        showToast(tab.id!, ["无法处理所选文本，请重试。"]);
      }
    })();
  });

  browser.runtime.onMessage.addListener((message: unknown, sender) => {
    const selectionUpdate = SelectionTextUpdateMessageSchema.safeParse(message);
    if (selectionUpdate.success) {
      if (sender.tab?.id !== undefined) {
        recentSelectionByTab.set(sender.tab.id, {
          text: selectionUpdate.data.selectionText,
          expiresAt: Date.now() + SELECTION_TTL_MS,
        });
      }
      return Promise.resolve(ok(null));
    }

    const latest = GetLatestContextMessageSchema.safeParse(message);
    if (latest.success) return getLastContext().then((context) => ok(context));

    const generateMarkdown = GenerateReadingMarkdownMessageSchema.safeParse(message);
    if (generateMarkdown.success) {
      const tabId = generateMarkdown.data.payload.tabId ?? sender.tab?.id;
      return prepareReadingMarkdown(generateMarkdown.data.payload.bookId, dependencies(tabId)).then(ok);
    }

    const ask = AskExternalAiMessageSchema.safeParse(message);
    if (ask.success) {
      const tabId = ask.data.payload.tabId ?? sender.tab?.id;
      const selectionText = ask.data.payload.selectionText || takeRecentSelection(tabId);
      if (tabId !== undefined) void browser.sidePanel.open({ tabId }).catch(() => undefined);
      return handleAsk(
        {
          context: ask.data.payload.context,
          selectionText,
          capturedAt: new Date().toISOString(),
          tabId,
        },
        tabId,
        ask.data.payload.templateId,
      ).then(ok);
    }
    const messageType = typeof message === "object" && message !== null && "type" in message && typeof message.type === "string"
      ? message.type
      : "unknown";
    return Promise.resolve(messageFailure("UNKNOWN_MESSAGE", `不支持的扩展消息：${messageType}`));
  });
});
