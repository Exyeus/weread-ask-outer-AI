import type { ClipboardPort } from "../../ports/clipboard-port";

const OFFSCREEN_PATH = "/offscreen.html";

export class ChromeClipboardAdapter implements ClipboardPort {
  async writeText(text: string): Promise<void> {
    const offscreenUrl = browser.runtime.getURL(OFFSCREEN_PATH);
    const contexts = await browser.runtime.getContexts({
      contextTypes: ["OFFSCREEN_DOCUMENT"],
      documentUrls: [offscreenUrl],
    });
    if (contexts.length === 0) {
      await browser.offscreen.createDocument({
        url: OFFSCREEN_PATH,
        reasons: ["CLIPBOARD"],
        justification: "Copy the prompt the user explicitly requested.",
      });
    }
    await browser.runtime.sendMessage({ type: "WRITE_OFFSCREEN_CLIPBOARD", text });
  }
}
