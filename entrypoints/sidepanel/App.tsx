import { useEffect, useMemo, useState } from "react";
import { createPromptContext, renderPrompt } from "../../src/domain/prompt-template";
import type { AskExternalAiResult } from "../../src/domain/operation-result";
import type { ReaderContextWithSelection } from "../../src/domain/page-context";
import { DEFAULT_TEMPLATE } from "../../src/settings/defaults";
import { ChromeSettingsRepository } from "../../src/adapters/chrome/chrome-settings-repository";

export function App() {
  const [reader, setReader] = useState<ReaderContextWithSelection | null>(null);
  const [template, setTemplate] = useState(DEFAULT_TEMPLATE.content);
  const [status, setStatus] = useState<AskExternalAiResult | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void Promise.all([
      browser.runtime.sendMessage({ type: "GET_LATEST_CONTEXT" }),
      new ChromeSettingsRepository().get(),
    ]).then(([response, settings]) => {
      if (response?.ok && response.data) setReader(response.data as ReaderContextWithSelection);
      const configured = settings.templates.find((item) => item.id === settings.defaultTemplateId);
      setTemplate(configured?.content ?? DEFAULT_TEMPLATE.content);
    });
  }, []);

  const preview = useMemo(() => {
    if (!reader) return "请先在微信读书中选中一段文字，然后从右键菜单选择“询问外部 AI”。";
    return renderPrompt(template, createPromptContext(reader.selectionText, reader.context));
  }, [reader, template]);

  async function run(): Promise<void> {
    if (!reader || busy) return;
    setBusy(true);
    try {
      const response = await browser.runtime.sendMessage({
        type: "ASK_EXTERNAL_AI",
        payload: { selectionText: reader.selectionText, context: reader.context },
      });
      if (response?.ok) setStatus(response.data as AskExternalAiResult);
    } finally {
      setBusy(false);
    }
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
        <textarea id="template" value={template} onChange={(event) => setTemplate(event.target.value)} rows={10} />
        <label htmlFor="preview">提示词预览</label>
        <textarea id="preview" value={preview} readOnly rows={12} />
      </section>
      <button type="button" disabled={!reader || busy} onClick={() => void run()}>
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
