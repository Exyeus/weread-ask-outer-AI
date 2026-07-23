import { defineConfig } from "wxt";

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
      "clipboardWrite",
    ],
    host_permissions: ["https://weread.qq.com/*"],
  },
});
