import { createPromptContext, renderPrompt } from "../domain/prompt-template";
import { failure, success, type AskExternalAiResult, type StepResult } from "../domain/operation-result";
import type { ReaderContextWithSelection } from "../domain/page-context";
import type { ClipboardPort } from "../ports/clipboard-port";
import type { DownloadPort } from "../ports/download-port";
import type { ExternalAiWindowPort } from "../ports/external-ai-window-port";
import type { ReadingDataProvider } from "../ports/reading-data-provider";
import type { SettingsRepository } from "../ports/settings-repository";
import { DEFAULT_AI_TARGETS } from "../settings/defaults";
import { isSafeExternalAiUrl } from "../settings/schema";

export interface AskExternalAiDependencies {
  clipboard: ClipboardPort;
  downloads: DownloadPort;
  windowManager: ExternalAiWindowPort;
  settings: SettingsRepository;
  readingData: ReadingDataProvider;
}

export async function askExternalAi(
  input: ReaderContextWithSelection,
  deps: AskExternalAiDependencies,
  templateId?: string,
): Promise<AskExternalAiResult> {
  if (!input.selectionText.trim()) {
    const empty = failure("EMPTY_SELECTION", "请先选中要讨论的文字。");
    return { prompt: "", promptBuilt: empty, clipboardWritten: empty, markdownExported: empty, externalAiOpened: empty };
  }

  const settings = await deps.settings.get();
  const template = settings.templates.find((item) => item.id === templateId)
    ?? settings.templates.find((item) => item.id === settings.defaultTemplateId)
    ?? settings.templates[0];
  const target = [...DEFAULT_AI_TARGETS, ...settings.customAiTargets].find(
    (item) => item.id === settings.defaultAiTargetId,
  );
  if (!template || !target || !isSafeExternalAiUrl(target.url)) {
    const invalid = failure("INVALID_EXTERNAL_AI_URL", "外部 AI 设置无效，请在设置页修正。");
    return { prompt: "", promptBuilt: invalid, clipboardWritten: invalid, markdownExported: invalid, externalAiOpened: invalid };
  }

  const markdownExported: StepResult = success("阅读资料可在侧栏中按需生成。");
  const filename = "";
  const prompt = renderPrompt(template.content, createPromptContext(input.selectionText, input.context, filename));

  let clipboardWritten;
  try {
    await deps.clipboard.writeText(prompt);
    clipboardWritten = success("提示词已复制。");
  } catch {
    clipboardWritten = failure("CLIPBOARD_WRITE_FAILED", "提示词复制失败。", true);
  }

  let externalAiOpened;
  try {
    const opened = await deps.windowManager.openOrFocus(target, settings.windowLayout);
    externalAiOpened = success(opened.reused ? `已聚焦 ${target.name}。` : `已打开 ${target.name}。`);
  } catch {
    externalAiOpened = failure("WINDOW_CREATE_FAILED", "无法打开外部 AI 窗口。", true);
  }

  return { prompt, promptBuilt: success("提示词已生成。"), clipboardWritten, markdownExported, externalAiOpened };
}
