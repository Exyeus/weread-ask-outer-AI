# 微信读书网页会话适配器

`WereadWebSessionProvider` 只在用户已经登录 `weread.qq.com` 的当前阅读标签页工作。后台通过 Content Script 发出固定请求，页面主世界脚本再以 `credentials: "same-origin"` 请求书籍信息、划线、个人想法和阅读进度。

扩展不会调用 Cookie API、不会将 Cookie 写入 Storage，也不会把 Cookie 放入任何消息或网络请求。页面脚本只回传经过 Provider Zod 校验所需的阅读资料数据。

端点契约参考同仓库 MIT 许可的 `obsidian-weread-plugin` Web 端实现。该适配器隔离在单独 Provider 中，并对未登录、限流、网络和响应结构变化显式失败；不得扩大为抓取整本正文或跨站会话访问。
