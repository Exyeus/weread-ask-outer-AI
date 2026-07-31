# WeRead External AI Bridge

基于 WXT、React 和 Manifest V3 的本地优先浏览器扩展。它把用户在微信读书网页选中的内容与可用页面上下文渲染为提示词，复制到剪贴板，并打开用户选择的外部 AI 页面；不会自动粘贴、上传或发送。

导出当前书籍的个人划线与想法时，请先在同一浏览器 Profile 登录微信读书网页。扩展直接使用网页的正常登录会话，但不会读取、保存或传输 Cookie。适配器与验证边界见 [网页会话说明](./docs/weread-web-session.md)。

详细产品与架构规范见 [README_WeRead_External_AI_Bridge.md](./README_WeRead_External_AI_Bridge.md)。导出 Markdown 功能参考了 [obsidian-weread-plugin](https://github.com/zhaohongxuan/obsidian-weread-plugin)

## TODO

- [ ] 修复 Markdown 导出的问题
- [ ] 完善 UI

## 开发

需要 Node.js 20.19+（推荐 Node.js 24 LTS）与 pnpm 10：

```bash
pnpm install
pnpm check
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

构建后在 Chrome 的“加载已解压的扩展程序”中选择 `.output/chrome-mv3`。真实站点联调前请完成 [手工冒烟清单](./tests/manual/smoke-checklist.md)。

## 使用

在微信读书网页选中文本后，扩展会在微信读书原有的六项选区工具栏末尾加入第七项“外部 AI”。点击它会复制已渲染的提示词并打开配置的外部 AI 页面；扩展不会自动粘贴或发送。微信读书使用自定义选区时，扩展仅在这次点击期间读取其原生“复制”动作产生的文本，不会写入 Storage。侧栏支持选择模板、打开设置管理多个模板，以及按需准备个人划线和想法 Markdown；文件生成后可拖到支持附件拖放的 AI 页面，或点击下载后自行上传。
