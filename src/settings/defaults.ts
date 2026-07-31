import type { ExternalAiTarget, WindowLayout } from "../ports/external-ai-window-port";
import type { PromptTemplate } from "../domain/prompt-template";
import type { Settings } from "./schema";

export const DEFAULT_TEMPLATE: PromptTemplate = {
  id: "deep-reading",
  name: "深度阅读",
  content: `你是我的深度阅读讨论伙伴。不要只复述原文，而要帮助我理解作者在此处真正解决的问题、论证结构、隐含前提，以及它与全书其他部分的联系。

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

不要默认赞同作者。若论证存在跳跃、概念偷换或隐藏条件，请明确指出。`,
};

export const DEFAULT_AI_TARGETS: readonly ExternalAiTarget[] = [
  { id: "chatgpt", name: "ChatGPT", url: "https://chatgpt.com/" },
  { id: "claude", name: "Claude", url: "https://claude.ai/" },
  { id: "gemini", name: "Gemini", url: "https://gemini.google.com/" },
];

export const DEFAULT_WINDOW_LAYOUT: WindowLayout = {
  aiWidthRatio: 0.38,
  minAiWidth: 480,
  minReaderWidth: 720,
};

export const DEFAULT_SETTINGS: Settings = {
  schemaVersion: 3,
  defaultAiTargetId: "chatgpt",
  customAiTargets: [],
  defaultTemplateId: DEFAULT_TEMPLATE.id,
  templates: [DEFAULT_TEMPLATE],
  exportEnabled: false,
  exportScope: "current-book",
  windowLayout: DEFAULT_WINDOW_LAYOUT,
};
