import { useEffect, useState } from "react";
import { ChromeSettingsRepository } from "../../src/adapters/chrome/chrome-settings-repository";
import { DEFAULT_AI_TARGETS, DEFAULT_SETTINGS, DEFAULT_TEMPLATE } from "../../src/settings/defaults";
import { isSafeExternalAiUrl, SettingsSchema, type Settings } from "../../src/settings/schema";

export function App() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [customUrl, setCustomUrl] = useState("");
  const [message, setMessage] = useState("");
  const repository = new ChromeSettingsRepository();

  useEffect(() => { void repository.get().then(setSettings); }, []);

  async function save(): Promise<void> {
    const parsed = SettingsSchema.safeParse(settings);
    if (!parsed.success) {
      setMessage(parsed.error.issues[0]?.message ?? "设置格式不正确。");
      return;
    }
    await repository.save(parsed.data);
    setSettings(parsed.data);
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

  const activeTemplate = settings.templates.find((item) => item.id === settings.defaultTemplateId)
    ?? settings.templates[0];

  function updateActiveTemplate(patch: Partial<typeof DEFAULT_TEMPLATE>): void {
    if (!activeTemplate) return;
    setSettings((current) => ({
      ...current,
      templates: current.templates.map((item) => item.id === activeTemplate.id ? { ...item, ...patch } : item),
    }));
  }

  function addTemplate(): void {
    const id = `template-${crypto.randomUUID()}`;
    const template = {
      id,
      name: `自定义模板 ${settings.templates.length + 1}`,
      content: activeTemplate?.content ?? DEFAULT_TEMPLATE.content,
    };
    setSettings((current) => ({ ...current, templates: [...current.templates, template], defaultTemplateId: id }));
  }

  function removeActiveTemplate(): void {
    if (!activeTemplate || settings.templates.length === 1) return;
    const templates = settings.templates.filter((item) => item.id !== activeTemplate.id);
    setSettings((current) => ({ ...current, templates, defaultTemplateId: templates[0]!.id }));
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
        <h2>微信读书连接</h2>
        <p>导出直接使用当前微信读书网页的登录会话。请先在此浏览器 Profile 中登录 <code>weread.qq.com</code>，再从阅读页触发扩展。</p>
        <p>扩展不读取、保存或传输 Cookie；请求仅在微信读书页面主世界内以该页面身份发出。</p>
      </section>
      <section>
        <h2>提示词模板</h2>
        <label htmlFor="template">默认模板</label>
        <select id="template" value={activeTemplate?.id ?? ""} onChange={(event) => setSettings({ ...settings, defaultTemplateId: event.target.value })}>
          {settings.templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
        </select>
        <div className="row">
          <button type="button" onClick={addTemplate}>新增模板</button>
          <button type="button" disabled={settings.templates.length === 1} onClick={removeActiveTemplate}>删除当前模板</button>
        </div>
        <label htmlFor="template-name">模板名称</label>
        <input id="template-name" value={activeTemplate?.name ?? ""} onChange={(event) => updateActiveTemplate({ name: event.target.value })} />
        <label htmlFor="template-content">模板内容</label>
        <textarea id="template-content" rows={18} value={activeTemplate?.content ?? ""} onChange={(event) => updateActiveTemplate({ content: event.target.value })} />
        <p>可用变量：<code>{"{{selection}}"}</code>、<code>{"{{bookTitle}}"}</code>、<code>{"{{author}}"}</code>、<code>{"{{chapterTitle}}"}</code>。</p>
      </section>
      <section>
        <h2>阅读资料 Markdown</h2>
        <p>在侧栏中按需生成个人划线、想法与笔记文件；不会自动下载。准备完成后可拖动文件图标到支持附件拖放的 AI 页面，或点击图标下载后从文件管理器上传。</p>
        <label htmlFor="ratio">AI 窗口宽度比例：{Math.round(settings.windowLayout.aiWidthRatio * 100)}%</label>
        <input id="ratio" type="range" min="20" max="80" value={settings.windowLayout.aiWidthRatio * 100} onChange={(event) => setSettings({ ...settings, windowLayout: { ...settings.windowLayout, aiWidthRatio: Number(event.target.value) / 100 } })} />
      </section>
      <button type="button" onClick={() => void save()}>保存设置</button>
      <p aria-live="polite">{message}</p>
    </main>
  );
}
