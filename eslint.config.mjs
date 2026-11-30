import js from "@eslint/js";
import globals from "globals";
import html from "eslint-plugin-html";

// 기본 권장 규칙에서, 일부러 오류를 무시하는 빈 catch만 허용한다.
// (진짜로 안 쓰는 변수, 빈 if/for 블록 등은 그대로 오류로 잡는다.)
const rules = {
  ...js.configs.recommended.rules,
  "no-unused-vars": ["error", { caughtErrors: "none" }],
  "no-empty": ["error", { allowEmptyCatch: true }],
  "no-useless-assignment": "warn"
};

export default [
  { ignores: ["android/**", ".claude/**", "node_modules/**"] },
  {
    files: ["index.html"],
    plugins: { html },
    languageOptions: { ecmaVersion: "latest", sourceType: "script", globals: { ...globals.browser } },
    rules
  },
  {
    files: ["sw.js"],
    languageOptions: { ecmaVersion: "latest", sourceType: "script", globals: { ...globals.serviceworker } },
    rules
  }
];
