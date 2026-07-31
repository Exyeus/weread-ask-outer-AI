# WeRead External AI Bridge

> 在微信读书网页版中选中文字，通过右键菜单生成高质量提示词、复制到剪贴板、按需导出个人划线与笔记，并打开用户自己的外部 AI 网页进行深入讨论。

## 0. 给编码 Agent 的首要指令

本仓库面向 AI Coding Agent 与人工开发者共同维护。开始编码前，必须完整阅读本 README，并遵守以下约束：

1. 先实现最小闭环，再扩展微信读书数据导出。
2. 不调用任何大模型 API，不代替用户发送消息。
3. 不读取、复制、上传或持久化 ChatGPT、微信读书的 Cookie。
4. 不通过脚本操作 ChatGPT 页面 DOM，不自动粘贴、不自动上传、不自动点击“发送”。
5. 仅导出用户自己的书籍元信息、划线、想法、笔记和阅读进度；默认不导出受版权保护的整本书正文。
6. 所有依赖浏览器 API 的逻辑必须通过 Port/Adapter 隔离，使核心逻辑可在 Node.js 中单元测试。
7. 微信读书页面 DOM 选择器必须集中管理，不允许散落在业务代码中。
8. 微信读书数据接口必须通过 `ReadingDataProvider` 抽象。不得在没有文档、测试和安全审查的情况下硬编码未公开接口。
9. 每完成一个里程碑，都要运行类型检查、单元测试、构建和对应的手工冒烟测试。
10. 不得为了“演示成功”绕过失败处理、权限检查、输入校验或测试。

---

## 1. 产品愿景

用户在微信读书网页版阅读时，常常希望把当前段落交给更强的外部 AI，并让 AI 同时理解：

- 当前选中的文字；
- 书名、作者和章节；
- 用户在当前书籍中的全部划线与笔记；
- 用户指定的其他书籍中的相关阅读材料；
- 用户自己的提问模板与学习目标。

现有微信读书内置 AI 的能力、模型选择和交互自由度有限；普通 AI 扩展通常又要求用户配置 API Key、把数据发送到第三方后端，或只能处理当前选文。

本项目不建立新的 AI 服务，而是成为一个**本地优先的上下文桥接器**：

```text
微信读书阅读现场
    ↓
获取选文与书籍上下文
    ↓
按模板生成提示词
    ↓
复制到剪贴板
    ↓
按需导出个人阅读资料 Markdown
    ↓
打开或聚焦用户自己的 ChatGPT / Claude / Gemini 等网页
    ↓
用户检查、粘贴、上传并主动发送
```

### 1.1 核心价值

- 用户继续使用自己已有的 AI 账户与登录 Profile。
- 插件不持有模型 API Key，不产生额外模型调用费用。
- 用户能在发送前检查完整提示词和附件。
- 插件不依赖 ChatGPT 页面 DOM，降低外部网站改版造成的维护成本。
- 阅读资料以 Markdown 保存，可进入 Obsidian、Git 或其他知识库。
- 通过适配器架构支持未来扩展到其他阅读网站与 AI 页面。

---

## 2. MVP 用户体验

### 2.1 主流程

1. 用户登录微信读书网页版并打开一本书。
2. 用户选中一段文字。
3. 用户右键，点击扩展菜单：`询问外部 AI`。
4. 插件获取：
   - 选中文字；
   - 当前书名；
   - 作者；
   - 当前章节；
   - 当前页面 URL；
   - 能可靠取得时的书籍 ID 和阅读进度。
5. 插件读取用户设置中的提示词模板。
6. 插件生成最终提示词并复制到剪贴板。
7. 若用户开启导出(参考 Obsidian-Weread 插件)：
   - 导出当前书籍的个人划线、想法与笔记；
   - 或导出用户预先选择的多本书；
   - 生成 Markdown 文件并下载。
8. 插件打开或聚焦外部 AI 窗口。
9. 用户自行粘贴提示词、上传 Markdown，并主动发送。

### 2.2 建议的反馈

完成后在微信读书页面显示一个短暂、非侵入式 Toast：

```text
提示词已复制
阅读资料已导出：Thinking in Systems.md
已打开 ChatGPT，请粘贴后发送
```

若部分步骤失败，应显示部分成功结果：

```text
提示词已复制
但阅读资料导出失败：微信读书授权已失效
ChatGPT 已打开
```

不得因为导出失败而阻止提示词复制和外部 AI 打开。

---

## 3. 范围与非目标

### 3.1 MVP 必须支持

- Chrome / Edge 等 Chromium 浏览器。
- Manifest V3。
- 微信读书网页版阅读页。
- 仅在用户选中文字时显示右键菜单。
- 获取选文和页面元数据。
- 可配置提示词模板。
- 复制最终提示词。
- 打开或聚焦一个外部 AI 页面。
- 插件 Side Panel：
  - 显示当前上下文；
  - 预览最终提示词；
  - 修改本次使用的模板；
  - 查看导出状态。
- 设置页：
  - 选择默认 AI；
  - 配置自定义 AI URL；
  - 配置模板；
  - 配置窗口布局；
  - 开关 Markdown 导出。
- 当前书籍个人阅读资料 Markdown 导出。
- 基础自动化测试与人工测试说明。

### 3.2 后续版本

- 多本书批量选择与导出。
- “主题书组”。
- 仅导出与当前选文相关的笔记。
- 导出到用户指定的固定目录结构。
- Obsidian Frontmatter 模板。
- 导出历史、增量同步与去重。
- 快捷键触发。
- Firefox 适配。
- 多阅读平台适配。
- 本地语义检索。

### 3.3 明确不做

- 不内嵌或伪装 ChatGPT 登录页面。
- 不绕过 ChatGPT、微信读书或浏览器的安全策略。
- 不自动操作 AI 网页输入框。
- 不自动发送消息。
- 不访问用户聊天历史。
- 不保存用户的 AI 登录凭据。
- 不上传阅读资料到本项目自建服务器。
- 不提供整本受版权保护书籍正文的批量下载功能。
- 不在未确认合法性和接口稳定性前逆向、抓取或传播未公开接口。

---

## 4. 技术选型

### 4.1 推荐栈

- Node.js 24 LTS
- pnpm
- TypeScript，开启严格模式
- WXT
- React
- Manifest V3
- Vitest
- WXT Vitest Plugin / Fake Browser
- Testing Library
- Playwright
- MSW，仅用于模拟 Reading Data Provider 的网络边界
- Zod，用于设置、消息和外部数据的运行时校验
- ESLint
- Prettier

### 4.2 为什么选择 WXT

WXT 对浏览器扩展的多个入口有清晰约定，可直接组织：

- Background Service Worker
- Content Script
- Side Panel
- Options Page
- Offscreen Document

它能生成 Manifest V3、提供开发时热更新，并对 Vitest 和浏览器 API 假实现提供一等支持。项目仍应保持业务逻辑与 WXT 解耦，避免未来迁移工具链时重写核心代码。

### 4.3 为什么使用 React

本项目的 Side Panel 和 Options Page 都有较多状态：

- 当前书籍上下文；
- 提示词预览；
- 模板切换；
- 导出范围；
- 授权状态；
- 部分成功/失败结果。

React 的生态、测试工具和 Agent 代码生成稳定性优于手写 DOM。MVP 不使用 Redux；使用组件状态、轻量 Context 和类型化 Storage Repository 即可。

---

## 5. 建议开发环境

### 5.1 推荐环境：Windows 原生开发

由于扩展最终运行在 Windows 版 Chrome / Edge 中，推荐：

- Windows 11
- Chrome Stable 或 Edge Stable
- VS Code
- Git
- Node.js 24 LTS
- pnpm
- 一个专用的浏览器开发 Profile

推荐使用 Windows 原生 Node.js，而不是第一天就把开发服务器放在 WSL 中。原因是：

- WXT 会自动启动浏览器；
- 扩展目录需要被 Chromium 直接加载；
- Windows 与 WSL 之间的路径、文件监听和浏览器启动参数更容易产生额外问题；
- Playwright 的持久化浏览器 Profile 与 Windows 浏览器路径在原生环境中更直接。

WSL 仍可用于普通代码编辑和 Git，但在扩展联调阶段建议至少保证以下命令能在 Windows 终端直接运行：

```powershell
pnpm dev
pnpm build
pnpm test
pnpm test:e2e
```

### 5.2 VS Code 推荐扩展

- ESLint
- Prettier
- Playwright Test for VS Code
- Error Lens，可选
- GitLens，可选

### 5.3 浏览器 Profile

不要用日常主 Profile 做自动化测试。建议创建：

```text
Chrome Profile: WeRead Bridge Dev
```

在此 Profile 中：

- 手动登录微信读书；
- 手动登录 ChatGPT；
- 只安装本项目开发版扩展；
- 不放入其他敏感扩展或重要工作标签页。

自动化测试使用另一个临时 Profile：

```text
.e2e-profile/
```

该目录必须加入 `.gitignore`。

---

## 6. 初始化项目

### 6.1 创建项目

```bash
pnpm dlx wxt@latest init
```

建议选择：

```text
Template: React
Language: TypeScript
Package manager: pnpm
```

若仓库已经初始化，则不要重复执行生成器，直接按本 README 补齐文件。

### 6.2 安装测试与质量工具

```bash
pnpm add zod
pnpm add -D vitest @testing-library/react @testing-library/user-event
pnpm add -D @playwright/test msw
pnpm add -D eslint prettier
pnpm exec playwright install chromium
```

具体版本由 `pnpm-lock.yaml` 锁定。`package.json` 应声明包管理器版本，例如：

```json
{
  "packageManager": "pnpm@10.17.1"
}
```

### 6.3 推荐脚本

```json
{
  "scripts": {
    "dev": "wxt",
    "build": "wxt build",
    "zip": "wxt zip",
    "prepare": "wxt prepare",
    "typecheck": "tsc --noEmit",
    "lint": "eslint .",
    "format": "prettier --write .",
    "format:check": "prettier --check .",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:coverage": "vitest run --coverage",
    "test:e2e": "playwright test",
    "test:e2e:ui": "playwright test --ui",
    "check": "pnpm typecheck && pnpm lint && pnpm test && pnpm build"
  }
}
```

若实际工具版本需要略微调整脚本，Agent 应同步更新本 README。

---

## 7. 建议目录结构 (如有公开的 Edge/Chrome Plugin Template, 可以采用!)

```text
.
├─ entrypoints/
│  ├─ background.ts
│  ├─ content.ts
│  ├─ sidepanel/
│  │  ├─ index.html
│  │  ├─ main.tsx
│  │  └─ App.tsx
│  ├─ options/
│  │  ├─ index.html
│  │  ├─ main.tsx
│  │  └─ App.tsx
│  └─ offscreen/
│     ├─ index.html
│     └─ main.ts
├─ src/
│  ├─ application/
│  │  ├─ ask-external-ai.ts
│  │  ├─ export-reading-data.ts
│  │  └─ initialize-extension.ts
│  ├─ domain/
│  │  ├─ book.ts
│  │  ├─ selection.ts
│  │  ├─ prompt-template.ts
│  │  ├─ reading-note.ts
│  │  ├─ export-scope.ts
│  │  └─ operation-result.ts
│  ├─ ports/
│  │  ├─ clipboard-port.ts
│  │  ├─ download-port.ts
│  │  ├─ external-ai-window-port.ts
│  │  ├─ page-context-port.ts
│  │  ├─ reading-data-provider.ts
│  │  └─ settings-repository.ts
│  ├─ adapters/
│  │  ├─ chrome/
│  │  │  ├─ chrome-clipboard-adapter.ts
│  │  │  ├─ chrome-download-adapter.ts
│  │  │  ├─ chrome-window-adapter.ts
│  │  │  └─ chrome-settings-repository.ts
│  │  ├─ weread/
│  │  │  ├─ selectors.ts
│  │  │  ├─ page-context-extractor.ts
│  │  │  ├─ official-provider.ts
│  │  │  └─ fixture-provider.ts
│  │  └─ markdown/
│  │     ├─ markdown-exporter.ts
│  │     └─ filename-sanitizer.ts
│  ├─ messaging/
│  │  ├─ messages.ts
│  │  └─ message-schema.ts
│  ├─ settings/
│  │  ├─ defaults.ts
│  │  ├─ schema.ts
│  │  └─ migrations.ts
│  ├─ ui/
│  │  ├─ components/
│  │  └─ styles/
│  └─ shared/
│     ├─ errors.ts
│     ├─ logger.ts
│     └─ result.ts
├─ tests/
│  ├─ unit/
│  ├─ component/
│  ├─ contract/
│  ├─ e2e/
│  │  ├─ fixtures/
│  │  ├─ extension.fixture.ts
│  │  └─ ask-external-ai.spec.ts
│  └─ manual/
│     └─ smoke-checklist.md
├─ test-pages/
│  ├─ weread-reader.html
│  ├─ external-ai.html
│  └─ server.ts
├─ docs/
│  ├─ architecture.md
│  ├─ selector-maintenance.md
│  ├─ privacy.md
│  └─ adr/
├─ public/
├─ wxt.config.ts
├─ vitest.config.ts
├─ playwright.config.ts
├─ tsconfig.json
├─ package.json
├─ pnpm-lock.yaml
└─ README.md
```

---

## 8. 架构原则

### 8.1 核心业务必须是纯逻辑

以下流程不应直接调用 `chrome.*`：

```ts
export interface AskExternalAiDependencies {
  clipboard: ClipboardPort;
  downloads: DownloadPort;
  windowManager: ExternalAiWindowPort;
  settings: SettingsRepository;
  readingData: ReadingDataProvider;
}

export async function askExternalAi(
  input: AskExternalAiInput,
  deps: AskExternalAiDependencies,
): Promise<AskExternalAiResult> {
  // 读取设置
  // 组装提示词
  // 写入剪贴板
  // 按需导出
  // 打开外部 AI
  // 返回每一步的独立结果
}
```

这样测试时可传入内存实现，不需要真的启动 Chrome。

### 8.2 Port/Adapter 边界

#### ClipboardPort

```ts
export interface ClipboardPort {
  writeText(text: string): Promise<void>;
}
```

#### DownloadPort

```ts
export interface DownloadRequest {
  filename: string;
  mimeType: "text/markdown;charset=utf-8";
  content: string;
}

export interface DownloadPort {
  download(request: DownloadRequest): Promise<void>;
}
```

#### ExternalAiWindowPort

```ts
export interface ExternalAiTarget {
  id: string;
  name: string;
  url: string;
}

export interface WindowLayout {
  aiWidthRatio: number;
  minAiWidth: number;
  minReaderWidth: number;
}

export interface ExternalAiWindowPort {
  openOrFocus(
    target: ExternalAiTarget,
    layout: WindowLayout,
  ): Promise<{ reused: boolean }>;
}
```

#### ReadingDataProvider

```ts
export interface ReadingDataProvider {
  getAuthorizationStatus(): Promise<AuthorizationStatus>;
  listBooks(): Promise<BookSummary[]>;
  getBookReadingData(bookId: string): Promise<BookReadingData>;
}
```

#### PageContextPort

```ts
export interface PageContextPort {
  getCurrentContext(tabId: number): Promise<ReaderPageContext>;
}
```

### 8.3 不要让 Service Worker 保存关键内存状态

Manifest V3 的 Background 是 Service Worker，可能被浏览器随时挂起。以下信息必须存入扩展 Storage：

- 用户设置；
- 当前提示词模板；
- 最近一次页面上下文；
- 外部 AI 窗口 ID；
- 设置 Schema 版本；
- 可恢复的导出状态。

短暂计算可以在内存中完成，但不能假设 Service Worker 永远存活。

### 8.4 浏览器 API 仅在入口函数内部注册

WXT 构建时会在非扩展环境中导入入口文件。不得在模块顶层调用浏览器 API。

正确：

```ts
export default defineBackground(() => {
  browser.contextMenus.onClicked.addListener(handleContextMenuClick);
});
```

错误：

```ts
browser.contextMenus.onClicked.addListener(handleContextMenuClick);

export default defineBackground(() => {});
```

---

## 9. Manifest 与权限

建议从最小权限开始：

```ts
// wxt.config.ts
export default defineConfig({
  modules: ["@wxt-dev/module-react"],
  manifest: {
    name: "WeRead External AI Bridge",
    description:
      "Bridge selected WeRead text and personal notes to the user's external AI page.",
    minimum_chrome_version: "116",
    permissions: [
      "contextMenus",
      "storage",
      "downloads",
      "offscreen",
      "sidePanel",
      "clipboardWrite"
    ],
    host_permissions: [
      "https://weread.qq.com/*"
    ]
  }
});
```

说明：

- `contextMenus`：创建“询问外部 AI”。
- `storage`：保存设置、迁移版本与最近状态。
- `downloads`：保存 Markdown。
- `offscreen`：Service Worker 需要 DOM 能力时完成剪贴板操作。
- `sidePanel`：显示插件自己的上下文控制台。
- `clipboardWrite`：写入最终提示词。
- `host_permissions`：读取微信读书页面上下文和调用明确允许的微信读书数据接口。

不要因为开发方便加入：

- `<all_urls>`
- `cookies`
- `webRequest`
- `debugger`
- `history`

若后续确实需要新权限，必须在 PR 中说明：

1. 为什么需要；
2. 是否存在更小权限方案；
3. 用户数据风险；
4. 如何测试；
5. 升级时是否会触发重新授权。

---

## 10. 页面上下文提取

### 10.1 首选信息来源

选中文字首选使用右键事件提供的 `selectionText`，避免再次读取页面选区时丢失。

页面元数据由 Content Script 获取，按可靠性排序：

1. 页面中的稳定语义属性；
2. URL 中的稳定标识；
3. 页面标题与可访问性属性；
4. DOM 文本；
5. 最后才使用易变 CSS 类名。

### 10.2 选择器集中管理

```ts
export const WEREAD_SELECTORS = {
  bookTitle: [
    '[data-testid="book-title"]',
    '.readerTopBar_title',
    'meta[property="og:title"]',
  ],
  chapterTitle: [
    '[data-testid="chapter-title"]',
    '.readerChapterContent_container h2',
  ],
} as const;
```

实际选择器必须通过真实页面验证。这里的示例不是已确认的最终选择器。

`page-context-extractor.ts` 只能调用 `selectors.ts` 中的定义。每个字段都应返回：

```ts
type ExtractedField<T> = {
  value: T | null;
  source: string | null;
  confidence: "high" | "medium" | "low";
};
```

### 10.3 DOM 变化时的降级

即使获取不到作者或章节，也应继续生成：

```text
书名：未知
章节：未知
页面：https://weread.qq.com/...
选文：...
```

只有选中文字为空时才阻止主流程。

---

## 11. 提示词系统

### 11.1 模板变量

MVP 支持：

```text
{{selection}}
{{bookTitle}}
{{author}}
{{chapterTitle}}
{{readerUrl}}
{{readingProgress}}
{{exportedMarkdownFilename}}
{{timestamp}}
```

缺失字段应使用空字符串或用户可理解的占位值，不得把 `undefined` 写入提示词。

### 11.2 默认模板

```text
你是我的深度阅读讨论伙伴。不要只复述原文，而要帮助我理解作者在此处真正解决的问题、论证结构、隐含前提，以及它与全书其他部分的联系。

书名：《{{bookTitle}}》
作者：{{author}}
章节：{{chapterTitle}}
阅读页面：{{readerUrl}}

我当前选中的内容：

{{selection}}

我可能还会上传一个 Markdown 文件，其中包含我在本书中的个人划线、笔记与想法。请结合这些材料：

1. 先用直觉化语言解释这段话；
2. 再说明它在全书论证中的作用；
3. 指出最容易误解的地方和可能的反例；
4. 给出一个具体案例；
5. 提出两个值得继续讨论的问题。

不要默认赞同作者。若论证存在跳跃、概念偷换或隐藏条件，请明确指出。
```

### 11.3 模板安全

模板只是字符串插值，不执行 JavaScript、HTML 或表达式。

不使用：

```text
eval
new Function
远程模板代码
```

建议实现一个只识别白名单变量的简单渲染器。未知变量保留原样并给出设置页警告。

---

## 12. Markdown 导出

### 12.1 数据边界

“导出本书 Markdown”在本项目中默认指：

- 书名；
- 作者；
- 书籍 ID；
- 封面 URL，可选；
- 阅读进度；
- 章节目录，在接口允许时；
- 用户自己的划线；
- 用户自己的想法与笔记；
- 用户自己的书评；
- 导出时间；
- 微信读书来源链接；
- 本次选中文字，可选。

默认不包含整本书正文。

### 12.2 建议格式

```markdown
---
title: "Thinking in Systems"
author: "Donella H. Meadows"
source: "WeRead"
book_id: "..."
exported_at: "2026-07-23T15:00:00-04:00"
reading_progress: 18
---

# Thinking in Systems

## 阅读信息

- 作者：Donella H. Meadows
- 阅读进度：18%
- 来源：微信读书

## 第二章 系统大观园

### 划线 1

> 原始划线内容

- 位置：双存量系统
- 划线时间：2026-07-20 10:31

#### 我的想法

这里让我想到生产者—消费者模型，但我还没有理解它为什么能改善现实决策。
```

### 12.3 文件名

必须清理 Windows 不允许的字符：

```text
< > : " / \ | ? *
```

建议：

```text
作者 - 书名 - WeRead Notes.md
```

若书名为空：

```text
WeRead Notes - <bookId>.md
```

### 12.4 幂等与排序

同一批数据多次导出时：

- 相同输入必须产生稳定顺序；
- 章节按书籍顺序；
- 同章节内按位置或创建时间；
- 不因对象遍历顺序导致随机 diff；
- 日期统一使用 ISO 8601；
- Markdown 序列化逻辑必须有快照测试。

---

## 13. 微信读书数据 Provider

### 13.1 首选实现

当前实现优先复用用户已经登录的微信读书网页会话，而不是让插件处理扫码、Cookie 或 API Key。固定请求必须在 `weread.qq.com` 页面主世界中以 `credentials: "same-origin"` 发出；浏览器可正常附带页面会话，但扩展不得读取、复制、保存或传输 Cookie。

实现前仍必须确认：

- 可调用的正式端点；
- 请求是否只在同源页面上下文运行；
- 返回 Schema；
- 频率限制；
- 浏览器扩展跨域策略；
- 用户协议允许的使用方式。

不得从本 README 猜测具体 API URL。

### 13.2 Provider 分层

```text
ReadingDataProvider
├─ WereadWebSessionProvider（当前实现）
├─ FixtureReadingDataProvider
└─ FutureOfficialProvider（待单独审查）
```

`FixtureReadingDataProvider` 必须最先实现，以便在没有真实微信读书账号和接口时完成 UI、Markdown 和流程开发。

### 13.3 实验性 Provider

若研究现有 Obsidian 微信读书插件或其他开源实现：

- 先检查 License；
- 保留必要署名；
- 不复制密钥、Cookie 或用户数据；
- 不把反向工程接口视为稳定公开 API；
- 用独立 Adapter 隔离；
- 通过 Feature Flag 默认关闭；
- 不在 CI 访问真实微信读书服务。

### 13.4 网页会话边界

- 用户自行在微信读书网页登录；插件不提供扫码登录。
- 主世界脚本只允许固定的个人资料请求，且只向隔离 Content Script 返回经过校验的结果。
- Background、Storage、日志和消息体中不得出现 Cookie、`Set-Cookie` 或 API Key。
- 登出、未登录和会话失效都应显示明确失败；不得尝试刷新、重放或持久化会话。

---

## 14. 外部 AI 窗口

### 14.1 默认目标

```ts
export const DEFAULT_AI_TARGETS = [
  {
    id: "chatgpt",
    name: "ChatGPT",
    url: "https://chatgpt.com/",
  },
  {
    id: "claude",
    name: "Claude",
    url: "https://claude.ai/",
  },
  {
    id: "gemini",
    name: "Gemini",
    url: "https://gemini.google.com/",
  },
] as const;
```

具体目标可由用户编辑。自定义 URL 必须：

- 解析为合法 URL；
- 只允许 `https:`，测试模式可允许 `http://127.0.0.1`；
- 设置页展示主机名；
- 不允许 `javascript:`、`data:`、`file:`。

### 14.2 打开而非嵌入

Side Panel 只显示插件自己的 UI。外部 AI 使用真正的顶层浏览器窗口，因为：

- 顶层页面能正常使用用户登录态；
- 文件上传、模型选择和历史会话正常；
- 不依赖目标网站允许 iframe；
- 插件不需要读取目标网站 Cookie。

### 14.3 窗口布局

默认：

```text
阅读窗口：62%
AI 窗口：38%
```

布局计算应是纯函数：

```ts
export function calculateSplitLayout(
  screenBounds: ScreenBounds,
  ratio: number,
  constraints: LayoutConstraints,
): SplitLayout;
```

必须处理：

- 单显示器；
- 多显示器；
- 高 DPI；
- 浏览器最大化状态；
- 可用宽度不足；
- 用户手动移动窗口；
- 已存在 AI 窗口；
- AI 窗口被关闭。

若无法可靠调整原窗口，只打开 AI 窗口，不破坏用户当前布局。

### 14.4 复用窗口

保存最近打开的 AI `windowId`。再次触发时：

1. 检查该窗口是否仍存在；
2. 若存在，聚焦；
3. 若 URL 主机与目标不一致，打开目标 URL；
4. 若不存在，创建新窗口；
5. 捕获窗口关闭事件并清理状态。

不要依赖进程内变量保存 `windowId`。

---

## 15. Clipboard 与 Offscreen Document

Background Service Worker 没有普通页面 DOM。Clipboard Adapter 应：

1. 优先在有用户手势的扩展页面中调用 Clipboard API；
2. 需要时创建 Offscreen Document；
3. 通过类型化消息把文本传给 Offscreen Document；
4. 写入后返回明确成功/失败；
5. 避免创建多个重复 Offscreen Document。

Offscreen Document 只做剪贴板，不承担业务状态。

---

## 16. Side Panel

### 16.1 主要区域

```text
当前书籍
当前章节
已选择字数
页面上下文完整度

提示词模板
提示词预览

上下文选项
[x] 当前选文
[x] 书名、作者、章节
[ ] 当前书籍阅读资料
[ ] 其他指定书籍

操作
[复制并打开外部 AI]
[仅复制]
[仅导出 Markdown]

状态
复制成功 / 导出失败原因 / 外部 AI 已打开
```

### 16.2 Side Panel 不应做的事

- 不直接放入 ChatGPT iframe；
- 不渲染用户全部笔记的大型列表作为 MVP；
- 不保存 AI 对话；
- 不自动监听 ChatGPT；
- 不要求用户把 API Key 交给本项目后端。

---

## 17. 消息协议

所有跨上下文通信必须有可判别联合类型和 Zod 校验。

```ts
export type ExtensionMessage =
  | {
      type: "GET_READER_CONTEXT";
      requestId: string;
    }
  | {
      type: "ASK_EXTERNAL_AI";
      requestId: string;
      payload: {
        selectionText: string;
        tabId: number;
      };
    }
  | {
      type: "EXPORT_READING_DATA";
      requestId: string;
      payload: {
        scope: ExportScope;
      };
    }
  | {
      type: "COPY_TO_CLIPBOARD";
      requestId: string;
      payload: {
        text: string;
      };
    };
```

响应统一：

```ts
export type MessageResponse<T> =
  | {
      ok: true;
      requestId: string;
      data: T;
    }
  | {
      ok: false;
      requestId: string;
      error: {
        code: string;
        message: string;
        retryable: boolean;
      };
    };
```

不允许跨上下文直接传递 `Error` 对象。

---

## 18. 错误模型

主流程由多个可独立成功的步骤组成：

```ts
export interface AskExternalAiResult {
  promptBuilt: StepResult;
  clipboardWritten: StepResult;
  markdownExported: StepResult & {
    filenames?: string[];
  };
  externalAiOpened: StepResult;
}
```

例如：

- 提示词成功；
- 剪贴板成功；
- Markdown 失败；
- ChatGPT 成功。

UI 应展示部分成功，不应只返回一个总的 `false`。

建议错误码：

```text
EMPTY_SELECTION
UNSUPPORTED_PAGE
PAGE_CONTEXT_UNAVAILABLE
CLIPBOARD_PERMISSION_DENIED
CLIPBOARD_WRITE_FAILED
READING_PROVIDER_UNAUTHORIZED
READING_PROVIDER_RATE_LIMITED
READING_PROVIDER_SCHEMA_CHANGED
MARKDOWN_SERIALIZATION_FAILED
DOWNLOAD_FAILED
INVALID_EXTERNAL_AI_URL
WINDOW_CREATE_FAILED
WINDOW_LAYOUT_FAILED
```

---

## 19. 测试策略总览

浏览器扩展不能只靠一种测试。采用四层测试：

```text
大量：纯函数与业务单元测试
中量：组件、消息与 Adapter 合约测试
少量：本地 Fixture 页面上的扩展 E2E
必要：真实微信读书与 ChatGPT 的人工冒烟测试
```

核心目标不是追求覆盖率数字，而是把不稳定的真实网站依赖压缩到最小边界。

---

## 20. 单元测试

### 20.1 必测纯函数

- 提示词变量插值；
- 缺失变量处理；
- 书名和文件名清理；
- Markdown 序列化；
- 笔记排序；
- 重复笔记去重；
- 日期格式化；
- 外部 AI URL 校验；
- 屏幕分栏计算；
- 设置 Schema 与迁移；
- 操作结果合并；
- 错误码映射。

### 20.2 浏览器 API 假实现

Vitest 使用 WXT 的测试插件：

```ts
// vitest.config.ts
import { defineConfig } from "vitest/config";
import { WxtVitest } from "wxt/testing/vitest-plugin";

export default defineConfig({
  plugins: [WxtVitest()],
  test: {
    environment: "happy-dom",
    setupFiles: ["./tests/setup.ts"],
  },
});
```

使用：

```ts
import { fakeBrowser } from "wxt/testing/fake-browser";

beforeEach(() => {
  fakeBrowser.reset();
});
```

可验证：

- Storage 写入与读取；
- Context Menu 是否注册；
- Runtime Message 是否被处理；
- 设置迁移是否执行；
- 关闭窗口后状态是否清理。

对于 Fake Browser 未实现的 API，不要把测试写成对内部库细节的依赖；改用自定义 Port 的内存 Adapter。

### 20.3 示例：提示词测试

```ts
it("builds a prompt from the selected text and page context", () => {
  const prompt = renderPrompt(DEFAULT_TEMPLATE, {
    selection: "系统的行为由结构产生。",
    bookTitle: "系统之美",
    author: "Donella H. Meadows",
    chapterTitle: "系统基础",
    readerUrl: "https://weread.qq.com/web/reader/example",
  });

  expect(prompt).toContain("系统的行为由结构产生。");
  expect(prompt).toContain("《系统之美》");
  expect(prompt).not.toContain("undefined");
});
```

### 20.4 示例：部分失败测试

```ts
it("opens the AI window even when Markdown export fails", async () => {
  const result = await askExternalAi(input, {
    clipboard: successfulClipboard,
    downloads: failingDownload,
    windowManager: successfulWindowManager,
    settings: inMemorySettings,
    readingData: fixtureReadingData,
  });

  expect(result.clipboardWritten.ok).toBe(true);
  expect(result.markdownExported.ok).toBe(false);
  expect(result.externalAiOpened.ok).toBe(true);
});
```

---

## 21. 组件测试

使用 Testing Library 测试 Side Panel 和 Options Page。

必测：

- 无当前阅读页时的空状态；
- 有选文时显示字数和预览；
- 切换模板后预览更新；
- 开启导出后显示授权状态；
- 无授权时操作按钮给出明确引导；
- 自定义 URL 非 HTTPS 时阻止保存；
- 导出失败但复制成功时显示部分成功；
- 未登录网页会话时给出明确引导；
- 设置页不提供 Cookie、扫码或 API Key 输入框；
- 键盘可访问性；
- Loading 状态不会重复提交。

组件测试不直接调用真实 Chrome API。通过 Provider 或 Context 注入测试实现。

---

## 22. Contract 测试

### 22.1 页面提取 Contract

在 `tests/contract/fixtures/` 保存经过清理的微信读书 DOM 片段：

```text
reader-basic.html
reader-missing-author.html
reader-chapter-transition.html
reader-layout-variant.html
```

每个 Fixture 只包含完成测试所需的最小 DOM，不保存整本书正文或用户真实笔记。

Contract 测试验证：

- 书名提取；
- 作者提取；
- 章节提取；
- URL / bookId 提取；
- 选择器降级顺序；
- 页面改版后失败是否可诊断。

若真实页面结构变化：

1. 添加新的匿名 Fixture；
2. 先写失败测试；
3. 修改集中式选择器；
4. 保留旧 Fixture，验证向后兼容；
5. 更新 `docs/selector-maintenance.md`。

### 22.2 Reading Data Provider Contract

为 Provider 定义统一测试套件：

```ts
export function readingDataProviderContract(
  createProvider: () => ReadingDataProvider,
) {
  // 授权状态
  // 列出书籍
  // 单本书读取
  // 空笔记
  // 多章节排序
  // 过期授权
  // 频率限制
  // Schema 变化
}
```

该套件应同时运行于：

- Fixture Provider；
- MSW 模拟的 Official Provider；
- 可选的本地手工 Official Provider。

真实服务不得加入 CI。

---

## 23. E2E 自动化测试

### 23.1 为什么需要本地仿真页

真实微信读书页面存在：

- 登录；
- 验证码或扫码；
- 页面结构更新；
- 网络波动；
- 账号风控；
- 受版权保护内容；
- CI 无法安全保存登录态。

因此自动 E2E 的主要目标不是验证腾讯服务器，而是验证：

```text
页面选文
→ Content Script
→ Runtime Message
→ Background Use Case
→ Clipboard Adapter
→ Markdown 生成
→ 外部 AI 测试窗口
```

### 23.2 本地测试页

`test-pages/weread-reader.html` 模拟：

- 书名；
- 作者；
- 章节；
- 多段正文；
- 可选中文本；
- 一个稳定 `data-testid` 结构；
- 页面结构缺失变体。

`test-pages/external-ai.html` 模拟外部 AI 顶层页面，显示：

```text
External AI Fixture
```

测试模式允许目标地址：

```text
http://127.0.0.1:<port>/external-ai.html
```

生产设置仍只允许 HTTPS。

### 23.3 Playwright 加载扩展

Chrome 扩展必须通过持久化 Chromium Context 加载。

概念配置：

```ts
import { chromium, test as base } from "@playwright/test";
import path from "node:path";

const extensionPath = path.resolve(".output/chrome-mv3");

const context = await chromium.launchPersistentContext(
  path.resolve(".e2e-profile"),
  {
    channel: "chromium",
    headless: false,
    args: [
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
    ],
  },
);
```

运行 E2E 前先构建：

```bash
pnpm build
pnpm test:e2e
```

CI 中 Chromium 对扩展加载的支持可能随版本变化。若新的 Headless 模式无法稳定加载扩展，使用有显示服务的 headed Chromium，例如 Linux 的 Xvfb。

### 23.4 如何取得 Extension ID

从 Service Worker URL 获取：

```ts
let serviceWorker = context.serviceWorkers()[0];

if (!serviceWorker) {
  serviceWorker = await context.waitForEvent("serviceworker");
}

const extensionId = new URL(serviceWorker.url()).host;
```

然后可直接访问扩展页面：

```ts
await page.goto(`chrome-extension://${extensionId}/sidepanel.html`);
```

### 23.5 必须自动化的 E2E

- 扩展能成功加载；
- Service Worker 启动；
- Content Script 在本地 Fixture 页运行；
- 页面上下文提取正确；
- Side Panel 页面可打开；
- 模板预览正确；
- “复制并打开”命令触发；
- 外部 AI Fixture 页面被打开；
- Markdown 生成结果与预期一致；
- 设置跨扩展页面持久化；
- 无选文时错误明确；
- 重复触发时复用目标窗口或至少不产生无限窗口。

---

## 24. 哪些部分不能完全依赖 Playwright

### 24.1 浏览器原生右键菜单

Chrome 的右键菜单属于浏览器 UI，不属于网页 DOM。Playwright 通常只能在页面中触发右键事件，不能稳定点击浏览器原生扩展菜单。

因此采用三段验证：

1. 单元测试：验证 `contextMenus.create()` 参数。
2. E2E：绕过原生菜单，直接触发与菜单相同的 Application Use Case 或 Runtime Message。
3. 人工冒烟：真实右键点击“询问外部 AI”。

不要为了自动化而使用屏幕坐标点击原生菜单，这类测试在分辨率、语言和系统缩放变化后极其脆弱。

### 24.2 Chrome 原生 Side Panel 外壳

可以直接测试 `sidepanel.html` 的 UI，但“浏览器侧边栏是否从右侧正确弹出”属于 Chrome 外壳行为，需要人工冒烟。

### 24.3 窗口真实位置

自动测试应验证：

- 布局计算结果；
- 调用了正确的 `windows.create/update` 参数；
- 新目标页确实打开。

不要在 CI 强制断言操作系统窗口像素位置，因为窗口管理器、DPI、任务栏和多显示器会产生差异。真实分栏效果放入人工测试。

### 24.4 ChatGPT 登录 Profile

自动 E2E 使用本地 `external-ai.html`，不登录 ChatGPT。

真实 ChatGPT 登录态复用只做人工冒烟：

- 在 `WeRead Bridge Dev` Profile 登录 ChatGPT；
- 手动加载开发扩展；
- 从微信读书触发；
- 确认新窗口保持登录；
- 确认插件没有申请 Cookie 权限；
- 确认用户仍需自行粘贴和发送。

---

## 25. Clipboard 测试

### 25.1 单元测试

使用内存 Clipboard：

```ts
class MemoryClipboard implements ClipboardPort {
  value = "";

  async writeText(text: string): Promise<void> {
    this.value = text;
  }
}
```

断言最终文本，而不是依赖系统剪贴板。

### 25.2 E2E

浏览器权限允许时，可授予剪贴板权限并读取结果。若扩展上下文限制导致不稳定，至少验证 Offscreen Document 收到正确消息，并保留一次人工剪贴板测试。

人工验证：

1. 触发“询问外部 AI”；
2. 打开记事本；
3. `Ctrl + V`；
4. 检查选文、书名、章节和模板指令；
5. 检查没有 `undefined`、空 JSON 或隐私字段。

---

## 26. 下载测试

### 26.1 核心断言

主要自动测试对象是：

```text
BookReadingData
→ MarkdownExporter
→ filename
→ content
```

必须测试：

- 中文书名；
- Windows 非法字符；
- Emoji；
- 空作者；
- 多章节；
- 无笔记；
- 超长标题；
- 重复笔记；
- 引用中含 `>`；
- 笔记中含 Markdown 特殊字符；
- 换行规范；
- UTF-8。

### 26.2 浏览器下载

Chrome Downloads API 的完整文件系统行为在 CI 中可能不稳定。Adapter 测试可以验证下载参数；真实文件下载放入：

- 本地 E2E，可选；
- 人工冒烟，必须。

人工验证下载后：

```bash
git diff --no-index expected.md actual.md
```

或使用 VS Code 比较文件。

---

## 27. 真实微信读书人工测试

创建：

```text
tests/manual/smoke-checklist.md
```

每次发布前至少完成：

### 27.1 基础流程

- [ ] 打开微信读书网页版并登录。
- [ ] 打开一本含个人划线的书。
- [ ] 选中普通中文段落。
- [ ] 右键菜单中出现“询问外部 AI”。
- [ ] 点击后出现成功 Toast。
- [ ] 粘贴内容与选文一致。
- [ ] 书名正确。
- [ ] 作者正确。
- [ ] 章节正确。
- [ ] 页面 URL 正确。
- [ ] ChatGPT 窗口打开。
- [ ] ChatGPT 仍处于登录状态。
- [ ] 插件没有自动发送。

### 27.2 边界情况

- [ ] 未选中文字。
- [ ] 选中跨段内容。
- [ ] 选中含引号和换行内容。
- [ ] 选中超长内容。
- [ ] 章节刚切换。
- [ ] 页面处于目录或书籍详情，而非阅读页。
- [ ] 微信读书登录过期。
- [ ] 没有个人划线的书。
- [ ] 书名含 Windows 非法文件名字符。
- [ ] 用户关闭 AI 窗口后再次触发。
- [ ] 两个显示器。
- [ ] 浏览器最大化。
- [ ] 系统缩放为 125% 或 150%。
- [ ] 网络断开时仍能复制当前选文。
- [ ] Markdown 导出失败时仍打开 AI。
- [ ] 自定义 AI URL 无效时不会打开危险 Scheme。

### 27.3 隐私检查

- [ ] Manifest 不含 `cookies`。
- [ ] Manifest 不含 `<all_urls>`。
- [ ] 日志不输出 API Key。
- [ ] 导出文件只含用户要求的数据。
- [ ] 没有请求项目自建服务器。
- [ ] 删除授权后 Storage 中不再存在 Key。
- [ ] ChatGPT 页面中没有注入 Content Script。

---

## 28. CI 建议

GitHub Actions 中执行：

```text
install
→ prepare
→ typecheck
→ lint
→ format check
→ unit tests
→ component tests
→ build
→ local fixture E2E
```

建议最初只在 Windows 本地运行真实扩展 E2E，在 CI 稳定后再加入 Linux + Xvfb。

CI 不应包含：

- 微信读书账号；
- 微信扫码；
- 真实 ChatGPT 登录；
- 真实用户笔记；
- 个人 API Key；
- 浏览器主 Profile。

推荐质量门槛：

```text
所有核心 Use Case 有单元测试
Markdown Exporter 分支覆盖充分
设置迁移 100% 测试
每个已修复 DOM 兼容问题都有 Fixture 回归测试
构建产物成功生成
```

不要把总体覆盖率 100% 作为目标。优先测试高风险边界。

---

## 29. 日志与诊断

开发模式允许结构化日志：

```ts
logger.info("reader_context_extracted", {
  hasBookTitle: true,
  hasAuthor: false,
  hasChapterTitle: true,
  selectionLength: 328,
});
```

不得记录：

- 完整 API Key；
- Cookie；
- ChatGPT 会话内容；
- 用户完整阅读笔记；
- 默认情况下的完整选文。

错误诊断可记录长度、字段是否存在、错误码和 Provider 名称。

生产模式默认关闭详细日志。

Side Panel 提供“复制诊断信息”时，只复制：

```text
extensionVersion
browserVersion
pageKind
providerName
authorizationStatus
errorCode
fieldAvailability
```

---

## 30. 设置 Schema 与迁移

```ts
const SettingsSchema = z.object({
  schemaVersion: z.number().int(),
  defaultAiTargetId: z.string(),
  customAiTargets: z.array(AiTargetSchema),
  defaultTemplateId: z.string(),
  templates: z.array(PromptTemplateSchema),
  exportEnabled: z.boolean(),
  exportScope: ExportScopeSchema,
  windowLayout: WindowLayoutSchema,
});
```

每次设置结构变化必须：

1. 增加 `schemaVersion`；
2. 增加迁移函数；
3. 测试旧版本设置；
4. 保留用户自定义模板；
5. 无法迁移时回退默认值并给出警告，而不是使扩展崩溃。

---

## 31. 安全与隐私

### 31.1 本地优先

MVP 不需要项目后端。所有数据留在：

- 微信读书页面；
- Chrome Extension Storage；
- 用户本地下载目录；
- 用户主动打开的外部 AI 页面。

### 31.2 外部 AI 的数据责任

插件应在首次使用时说明：

> 复制或上传到外部 AI 的内容将受该 AI 服务的隐私政策约束。插件只准备上下文，不会自动发送。请在发送前自行检查。

### 31.3 Content Script 范围

Content Script 只匹配微信读书必要页面。不得注入：

```text
chatgpt.com
claude.ai
gemini.google.com
```

打开外部 AI 窗口不等于读取其页面。

### 31.4 依赖安全

- 锁定 `pnpm-lock.yaml`；
- 不加载远程 JavaScript；
- 不从 CDN 加载运行时代码；
- 定期审查依赖；
- 谨慎使用自动更新的 Prompt 模板；
- 发布包只包含构建产物和必要静态资源。

---

## 32. 开发里程碑

### Milestone 0：工程骨架与测试基础

交付：

- WXT + React + TypeScript；
- Side Panel 空页面；
- Options 空页面；
- Vitest 配置；
- Playwright 扩展 Fixture；
- 本地 Weread Fixture 页面；
- CI 基础；
- `pnpm check` 通过。

完成标准：

```text
扩展能加载
测试能运行
构建能成功
无真实网站依赖
```

### Milestone 1：选文 → 提示词 → 剪贴板

交付：

- 右键菜单注册；
- 选文输入；
- 页面上下文提取；
- 默认模板；
- Clipboard Port；
- Toast；
- 单元测试和本地 E2E。

完成标准：

```text
在本地 Fixture 页面选中文字
触发同一业务命令
剪贴板得到完整提示词
```

人工标准：

```text
真实微信读书右键菜单可用
```

### Milestone 2：外部 AI 窗口

交付：

- AI Target 设置；
- URL 校验；
- 窗口创建与复用；
- 分栏计算；
- 本地 External AI Fixture；
- 失败降级。

完成标准：

```text
触发后打开本地 External AI Fixture
重复触发不会无限创建窗口
```

人工标准：

```text
ChatGPT Profile 登录态保留
```

### Milestone 3：Side Panel 与设置

交付：

- 当前上下文；
- 模板预览；
- AI 选择；
- 窗口比例；
- 本次操作状态；
- 设置迁移。

### Milestone 4：当前书籍阅读资料导出

交付：

- Fixture Provider；
- Web Session Provider；
- Markdown Exporter；
- Download Adapter；
- 网页登录状态提示；
- 当前书导出；
- Contract 测试。

网页会话接口必须隔离、校验并有手工回归；Fixture Provider 仍用于无需真实账号的开发与测试。

### Milestone 5：多书导出

交付：

- 书籍列表；
- 多选；
- 批量导出；
- 文件名冲突处理；
- 导出进度；
- 取消与部分失败；
- 性能测试。

### Milestone 6：发布准备

交付：

- 隐私说明；
- 权限解释；
- 图标；
- Chrome Web Store 文案；
- 更新测试；
- 手工测试记录；
- ZIP 构建；
- Release Checklist。

---

## 33. Definition of Done

一个功能只有同时满足以下条件才算完成：

- 有明确用户行为；
- 有错误与降级行为；
- 类型检查通过；
- 核心逻辑有测试；
- DOM 逻辑有 Fixture；
- UI 有组件测试；
- 需要时有 E2E；
- 权限没有无谓扩大；
- README 或对应文档已更新；
- 不输出敏感信息；
- `pnpm check` 通过；
- 对浏览器原生 UI 的功能完成手工冒烟。

---

## 34. Agent 工作方式

编码 Agent 应按以下循环工作：

```text
读取 README 与现有代码
→ 明确当前 Milestone
→ 找到最小可测试切片
→ 先定义类型和 Port
→ 写纯业务逻辑
→ 写单元测试
→ 实现 Chrome Adapter
→ 写组件/Contract/E2E
→ 运行 pnpm check
→ 更新 README/ADR
→ 总结修改与仍需人工测试的部分
```

每次提交应小而可验证。例如：

```text
feat(prompt): add deterministic template renderer
test(markdown): cover chapter ordering and filename sanitization
feat(background): register selection context menu
feat(window): open or focus external AI target
```

Agent 不应一次性生成整个系统后才尝试运行。每个 Milestone 至少产生一个可运行的垂直切片。

### 34.1 Agent 遇到未知接口时

不要猜测。应：

1. 搜索官方文档；
2. 检查已有开源项目及 License；
3. 把接口封装在 Provider；
4. 建立匿名 Fixture；
5. 明确标记 `TODO`；
6. 让其他功能先基于 Fixture Provider 完成；
7. 在真实接口确认后再替换 Adapter。

### 34.2 Agent 遇到微信读书 DOM 变化时

不要到处增加 `querySelector`。应：

1. 保存最小匿名 DOM Fixture；
2. 写失败测试；
3. 更新 `selectors.ts`；
4. 添加选择器来源与置信度；
5. 确认旧 Fixture 仍通过；
6. 更新维护文档。

---

## 35. 推荐首个开发任务

第一个任务不要接微信读书真实接口。先完成以下垂直切片：

```text
本地 Weread Fixture 页面
→ 选中文字
→ 触发 ASK_EXTERNAL_AI
→ 获取书名/章节
→ 渲染默认模板
→ 写入 Memory Clipboard
→ 打开本地 External AI Fixture
→ 在 Side Panel 显示结果
```

对应测试：

```text
renderPrompt 单元测试
pageContextExtractor Contract 测试
askExternalAi 部分失败测试
Side Panel 组件测试
Playwright 本地扩展 E2E
```

完成这一切后，再进行真实微信读书页面和官方 Reading Data Provider 联调。

---

## 36. 手动加载构建产物

```bash
pnpm build
```

Chrome 中：

1. 打开 `chrome://extensions`。
2. 开启“开发者模式”。
3. 点击“加载已解压的扩展程序”。
4. 选择：

```text
.output/chrome-mv3
```

5. 在扩展详情中允许必要权限。
6. 打开微信读书阅读页。
7. 打开 `chrome://extensions`，点击本扩展的 Service Worker 链接查看 Background 日志。
8. Side Panel 页面可单独打开 DevTools 调试。

开发时可使用：

```bash
pnpm dev
```

WXT 通常会启动带扩展的浏览器实例。真实登录联调时，也可以把构建目录手动加载到专用 Chrome Profile。

---

## 37. 发布前检查

```bash
pnpm install --frozen-lockfile
pnpm check
pnpm test:e2e
pnpm zip
```

人工确认：

- 权限与 README 一致；
- ZIP 中没有 `.env`、测试 Profile、真实 Fixture 或用户数据；
- API Key 未写入构建产物；
- 生产模式禁用测试 HTTP AI 地址；
- Content Script 仅匹配微信读书；
- 隐私说明准确；
- Markdown 示例不含真实用户数据；
- Chrome 和 Edge 至少各测试一次。

---

## 38. 已知风险

### 38.1 微信读书 DOM 改版

应对：集中式选择器、Contract Fixture、可诊断降级。

### 38.2 阅读数据接口变化

应对：Provider 隔离、Schema 校验、错误码、Fixture Provider。

### 38.3 Service Worker 被回收

应对：不依赖长驻内存，关键状态存 Storage。

### 38.4 Clipboard 权限差异

应对：Port 抽象、Offscreen Document、人工测试、可退化为 Side Panel 中手动复制按钮。

### 38.5 多显示器窗口布局

应对：纯函数计算、保守降级、允许用户关闭自动分栏。

### 38.6 用户误以为插件自动保护发送数据

应对：明确提示外部 AI 数据政策，保持“用户自行粘贴与发送”。

### 38.7 “整本书 Markdown”版权误解

应对：UI 使用“导出个人阅读资料”，默认不导出正文。

---

## 39. 参考资料

开发时优先查阅官方文档：

- Chrome Extensions Get Started  
  https://developer.chrome.com/docs/extensions/get-started

- Manifest V3  
  https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3

- Context Menus  
  https://developer.chrome.com/docs/extensions/reference/api/contextMenus

- Side Panel  
  https://developer.chrome.com/docs/extensions/reference/api/sidePanel

- Offscreen Document  
  https://developer.chrome.com/docs/extensions/reference/api/offscreen

- Windows API  
  https://developer.chrome.com/docs/extensions/reference/api/windows

- Downloads API  
  https://developer.chrome.com/docs/extensions/reference/api/downloads

- WXT  
  https://wxt.dev/

- WXT Unit Testing  
  https://wxt.dev/guide/essentials/unit-testing

- WXT E2E Testing  
  https://wxt.dev/guide/essentials/e2e-testing

- Playwright Chrome Extensions  
  https://playwright.dev/docs/chrome-extensions

- Vitest  
  https://vitest.dev/

- 微信读书 Skill / API Key 页面  
  https://weread.qq.com/r/weread-skills

可参考但不得盲目复制的开源项目：

- Obsidian WeRead Plugin  
  https://github.com/zhaohongxuan/obsidian-weread-plugin

- Bookline  
  https://github.com/JarryChung/bookline

使用任何第三方代码前必须检查其当前 License、维护状态和接口合法性。

---

## 40. 项目一句话原则

> 插件只负责把阅读现场组织成用户可检查、可携带的上下文；模型选择、登录身份、附件上传和最终发送始终由用户掌控。
