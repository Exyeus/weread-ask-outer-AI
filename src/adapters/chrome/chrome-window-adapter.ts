import type { ExternalAiTarget, ExternalAiWindowPort, WindowLayout } from "../../ports/external-ai-window-port";

const AI_WINDOW_KEY = "externalAiWindowId";

function calculateWidth(screenWidth: number, layout: WindowLayout): number | undefined {
  const desired = Math.round(screenWidth * layout.aiWidthRatio);
  if (screenWidth - desired < layout.minReaderWidth) return undefined;
  return Math.max(layout.minAiWidth, desired);
}

export class ChromeWindowAdapter implements ExternalAiWindowPort {
  async openOrFocus(target: ExternalAiTarget, layout: WindowLayout): Promise<{ reused: boolean }> {
    const stored = await browser.storage.local.get(AI_WINDOW_KEY);
    const previousId = stored[AI_WINDOW_KEY] as number | undefined;
    if (previousId !== undefined) {
      try {
        const existing = await browser.windows.get(previousId, { populate: true });
        const existingUrl = existing.tabs?.[0]?.url;
        if (existingUrl && new URL(existingUrl).host === new URL(target.url).host) {
          await browser.windows.update(previousId, { focused: true });
          return { reused: true };
        }
      } catch {
        await browser.storage.local.remove(AI_WINDOW_KEY);
      }
    }

    const current = await browser.windows.getCurrent();
    const width = current.width ? calculateWidth(current.width, layout) : undefined;
    const created = await browser.windows.create({
      url: target.url,
      type: "popup",
      focused: true,
      width,
      height: current.height,
      top: current.top,
      left: width !== undefined && current.left !== undefined && current.width !== undefined
        ? current.left + current.width - width
        : undefined,
    });
    if (!created) throw new Error("Browser did not create an AI window");
    if (created.id !== undefined) await browser.storage.local.set({ [AI_WINDOW_KEY]: created.id });
    return { reused: false };
  }
}
