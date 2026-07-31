import { useEffect, useMemo, useState } from "react";
import { ChromeSettingsRepository } from "../../src/adapters/chrome/chrome-settings-repository";
import { createPromptContext, renderPrompt } from "../../src/domain/prompt-template";
import type { AskExternalAiResult } from "../../src/domain/operation-result";
import type { ReaderContextWithSelection } from "../../src/domain/page-context";
import { ContextUpdatedMessageSchema, ReaderContextWithSelectionSchema } from "../../src/messaging/messages";
import { DEFAULT_SETTINGS } from "../../src/settings/defaults";
import type { Settings } from "../../src/settings/schema";

type ReadingMarkdownResult =
  | { ok: true; filename: string; content: string }
  | { ok: false; message: string; retryable?: boolean };

function asDownloadUrl(content: string): string {
  return `data:text/markdown;charset=utf-8,${encodeURIComponent(content)}`;
}

export function App() {
  const [reader, setReader] = useState<ReaderContextWithSelection | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [templateId, setTemplateId] = useState(DEFAULT_SETTINGS.defaultTemplateId);
  const [status, setStatus] = useState<AskExternalAiResult | null>(null);
  const [markdown, setMarkdown] = useState<ReadingMarkdownResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [preparingMarkdown, setPreparingMarkdown] = useState(false);

  useEffect(() => {
    void Promise.all([
      browser.runtime.sendMessage({ type: "GET_LATEST_CONTEXT" }),
      new ChromeSettingsRepository().get(),
    ]).then(([response, configured]) => {
      if (response?.ok && response.data) setReader(response.data as ReaderContextWithSelection);
      setSettings(configured);
      setTemplateId(configured.defaultTemplateId);
    });

    const onMessage = (message: unknown) => {
      const updated = ContextUpdatedMessageSchema.safeParse(message);
      if (updated.success) setReader(updated.data.context);
    };
    browser.runtime.onMessage.addListener(onMessage);
    const onStorageChanged = (changes: Record<string, { newValue?: unknown }>, areaName: string) => {
      if (areaName !== "local" || !changes.lastReaderContext?.newValue) return;
      const updated = ReaderContextWithSelectionSchema.safeParse(changes.lastReaderContext.newValue);
      if (updated.success) setReader(updated.data);
    };
    browser.storage.onChanged.addListener(onStorageChanged);
    return () => {
      browser.runtime.onMessage.removeListener(onMessage);
      browser.storage.onChanged.removeListener(onStorageChanged);
    };
  }, []);

  const template = settings.templates.find((item) => item.id === templateId)
    ?? settings.templates.find((item) => item.id === settings.defaultTemplateId)
    ?? settings.templates[0];
  const preview = useMemo(() => {
    if (!reader || !template) return "请先在微信读书中选中一段文字，然后点击工具栏中的“外部 AI”。";
    return renderPrompt(template.content, createPromptContext(reader.selectionText, reader.context));
  }, [reader, template]);
  const markdownUrl = markdown?.ok ? asDownloadUrl(markdown.content) : "";

  async function run(): Promise<void> {
    if (!reader || !template || busy) return;
    setBusy(true);
    try {
      const response = await browser.runtime.sendMessage({
        type: "ASK_EXTERNAL_AI",
        payload: {
          selectionText: reader.selectionText,
          context: reader.context,
          tabId: reader.tabId,
          templateId: template.id,
        },
      });
      if (response?.ok) setStatus(response.data as AskExternalAiResult);
    } finally {
      setBusy(false);
    }
  }

  async function prepareMarkdown(): Promise<void> {
    if (!reader?.context.bookId.value || preparingMarkdown) return;
    setPreparingMarkdown(true);
    try {
      const response = await browser.runtime.sendMessage({
        type: "GENERATE_READING_MARKDOWN",
        payload: { bookId: reader.context.bookId.value, tabId: reader.tabId },
      });
      if (response?.ok) setMarkdown(response.data as ReadingMarkdownResult);
      else setMarkdown({ ok: false, message: response?.error?.message ?? "阅读资料生成失败。" });
    } finally {
      setPreparingMarkdown(false);
    }
  }

  function setDragData(event: React.DragEvent<HTMLAnchorElement>): void {
    if (!markdown?.ok) return;
    event.dataTransfer.effectAllowed = "copy";
    try {
      event.dataTransfer.items.add(new File(
        [markdown.content],
        markdown.filename,
        { type: "text/markdown" },
      ));
    } catch {
      // DownloadURL remains available for drop targets that reject synthetic
      // File objects or do not expose DataTransferItemList.add().
    }
    event.dataTransfer.setData("DownloadURL", `text/markdown:${markdown.filename}:${markdownUrl}`);
    event.dataTransfer.setData("text/plain", markdown.filename);
  }

  return (
    <main>
      <h1>WeRead External AI Bridge</h1>
      <section>
        <h2>当前上下文</h2>
        <p><b>书籍：</b>{reader?.context.bookTitle.value ?? "尚未获取"}</p>
        <p><b>章节：</b>{reader?.context.chapterTitle.value ?? "未知"}</p>
        <p><b>已选字数：</b>{reader?.selectionText.length ?? 0}</p>
      </section>
      <section>
        <label htmlFor="template">本次提示词模板</label>
        <select id="template" value={template?.id ?? ""} onChange={(event) => setTemplateId(event.target.value)}>
          {settings.templates.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <button className="secondary" type="button" onClick={() => void browser.runtime.openOptionsPage()}>
          管理模板
        </button>
        <label htmlFor="preview">提示词预览</label>
        <textarea id="preview" value={preview} readOnly rows={12} />
      </section>
      <section>
        <h2>本书阅读资料</h2>
        <p>按需生成 Markdown；不会自动下载或上传。</p>
        {!markdown?.ok && (
          <button type="button" disabled={!reader?.context.bookId.value || preparingMarkdown} onClick={() => void prepareMarkdown()}>
            {preparingMarkdown ? "正在生成…" : "准备 Markdown 文件"}
          </button>
        )}
        {markdown?.ok && (
          <a className="markdown-file" href={markdownUrl} download={markdown.filename} draggable onDragStart={setDragData}>
            <span aria-hidden="true">📄</span> {markdown.filename}
          </a>
        )}
        {markdown && !markdown.ok && <p className="error">{markdown.message}</p>}
      </section>
      <button type="button" disabled={!reader || !template || busy} onClick={() => void run()}>
        {busy ? "处理中…" : "复制并打开外部 AI"}
      </button>
      {status && (
        <section aria-live="polite">
          <h2>操作状态</h2>
          {[status.clipboardWritten, status.markdownExported, status.externalAiOpened].map((step, index) => (
            <p key={index} className={step.ok ? "success" : "error"}>{step.message}</p>
          ))}
        </section>
      )}
    </main>
  );
}
