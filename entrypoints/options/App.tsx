import { useEffect, useState } from "react";
import { ChromeSettingsRepository } from "../../src/adapters/chrome/chrome-settings-repository";
import { DEFAULT_AI_TARGETS, DEFAULT_SETTINGS } from "../../src/settings/defaults";
import { isSafeExternalAiUrl, type Settings } from "../../src/settings/schema";

export function App() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [customUrl, setCustomUrl] = useState("");
  const [message, setMessage] = useState("");
  const repository = new ChromeSettingsRepository();

  useEffect(() => { void repository.get().then(setSettings); }, []);

  async function save(): Promise<void> {
    await repository.save(settings);
    setMessage("设置已保存。发送给外部 AI 的内容仍需由你自行检查、粘贴并发送。");
  }

  function addCustomTarget(): void {
    if (!isSafeExternalAiUrl(customUrl)) {
      setMessage("自定义 AI URL 必须是 HTTPS 地址。");
      return;
    }
    const url = new URL(customUrl);
    const target = { id: `custom-${crypto.randomUUID()}`, name: url.hostname, url: url.toString() };
    setSettings((current) => ({ ...current, customAiTargets: [...current.customAiTargets, target], defaultAiTargetId: target.id }));
    setCustomUrl("");
  }

  const targets = [...DEFAULT_AI_TARGETS, ...settings.customAiTargets];
  return (
    <main>
      <h1>WeRead External AI Bridge 设置</h1>
      <section>
        <label htmlFor="target">默认外部 AI</label>
        <select id="target" value={settings.defaultAiTargetId} onChange={(event) => setSettings({ ...settings, defaultAiTargetId: event.target.value })}>
          {targets.map((target) => <option key={target.id} value={target.id}>{target.name}</option>)}
        </select>
        <label htmlFor="custom-url">自定义 AI URL（仅 HTTPS）</label>
        <div className="row"><input id="custom-url" value={customUrl} onChange={(event) => setCustomUrl(event.target.value)} placeholder="https://ai.example.com/" /><button type="button" onClick={addCustomTarget}>添加</button></div>
      </section>
      <section>
        <label htmlFor="template">默认提示词模板</label>
        <textarea id="template" rows={18} value={settings.templates[0]?.content ?? ""} onChange={(event) => setSettings({ ...settings, templates: [{ ...settings.templates[0]!, content: event.target.value }] })} />
        <p>可用变量：<code>{"{{selection}}"}</code>、<code>{"{{bookTitle}}"}</code>、<code>{"{{author}}"}</code>、<code>{"{{chapterTitle}}"}</code>。</p>
      </section>
      <section>
        <label><input type="checkbox" checked={settings.exportEnabled} onChange={(event) => setSettings({ ...settings, exportEnabled: event.target.checked })} /> 导出当前书籍的个人划线、想法与笔记 Markdown</label>
        <p>阅读资料的官方授权接口尚未配置；开启后会保留复制与打开 AI 的主流程，并明确提示导出未完成。</p>
        <label htmlFor="ratio">AI 窗口宽度比例：{Math.round(settings.windowLayout.aiWidthRatio * 100)}%</label>
        <input id="ratio" type="range" min="20" max="80" value={settings.windowLayout.aiWidthRatio * 100} onChange={(event) => setSettings({ ...settings, windowLayout: { ...settings.windowLayout, aiWidthRatio: Number(event.target.value) / 100 } })} />
      </section>
      <button type="button" onClick={() => void save()}>保存设置</button>
      <p aria-live="polite">{message}</p>
    </main>
  );
}
