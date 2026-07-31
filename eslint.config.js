import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      ".output",
      ".wxt",
      "node_modules",
      "playwright-report",
      // Reference implementation, maintained and linted by its own project.
      "obsidian-weread-plugin",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
    },
  },
);
