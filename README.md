# WeRead External AI Bridge

基于 WXT、React 和 Manifest V3 的本地优先浏览器扩展。它把用户在微信读书网页选中的内容与可用页面上下文渲染为提示词，复制到剪贴板，并打开用户选择的外部 AI 页面；不会自动粘贴、上传或发送。

详细产品与架构规范见 [README_WeRead_External_AI_Bridge.md](./README_WeRead_External_AI_Bridge.md)。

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
