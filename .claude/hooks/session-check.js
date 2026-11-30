// SessionStart 훅: 이 컴퓨터에서 Munez 개발 준비가 다 됐는지 확인한다.
// 다 준비돼 있으면 아무것도 출력하지 않고, 빠진 것이 있을 때만 알려 준다. (자동으로 설치하지는 않는다)
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const p = (...a) => path.join(root, ...a);
const unescape = (s) => s.trim().replace(/\\(.)/g, "$1"); // .properties 의 C\:\\Users 형식
const issues = [];

// 1. ESLint (ESLint 훅·pre-commit이 사용)
if (!fs.existsSync(p("node_modules", "eslint", "bin", "eslint.js")))
  issues.push("ESLint가 설치되지 않았어요 → 저장소 폴더에서 `npm install` (그동안 ESLint 훅과 pre-commit은 검사를 건너뜀)");

// 2. pre-commit 연결
let hooksPath = "";
try { hooksPath = execFileSync("git", ["config", "--get", "core.hooksPath"], { cwd: root, encoding: "utf8" }).trim(); } catch (e) {}
if (hooksPath !== ".githooks")
  issues.push("pre-commit이 연결되지 않았어요 → `npm install`을 하면 자동으로 연결돼요 (또는 `git config core.hooksPath .githooks`)");

// 3. 안드로이드 빌드용 JDK (android-check 훅·release-apk 스킬이 사용)
let javaHome = "";
try {
  const m = fs.readFileSync(p("android", ".gradle", "config.properties"), "utf8").match(/^java\.home=(.+)$/m);
  if (m) javaHome = unescape(m[1]);
} catch (e) {}
if (!javaHome) javaHome = process.env.JAVA_HOME || "";
if (!javaHome || !fs.existsSync(javaHome))
  issues.push("안드로이드 빌드용 JDK를 찾지 못했어요 → Android Studio로 android 폴더를 한 번 열어 Gradle JDK(21)를 정하세요");

// 4. Android SDK
let sdk = "";
try {
  const m = fs.readFileSync(p("android", "local.properties"), "utf8").match(/^sdk\.dir=(.+)$/m);
  if (m) sdk = unescape(m[1]);
} catch (e) {}
if (!sdk) sdk = process.env.ANDROID_HOME || "";
if (!sdk || !fs.existsSync(sdk))
  issues.push("Android SDK를 찾지 못했어요 → Android Studio로 android 폴더를 열면 local.properties가 만들어져요");

// 5. 접근성 MCP가 쓰는 Chrome 경로 (.mcp.json)
try {
  const mcp = JSON.parse(fs.readFileSync(p(".mcp.json"), "utf8"));
  const chrome = ((((mcp.mcpServers || {})["a11y-accessibility"]) || {}).env || {}).PUPPETEER_EXECUTABLE_PATH;
  if (chrome && !fs.existsSync(chrome))
    issues.push(`a11y MCP가 쓰는 Chrome이 없어요 (${chrome}) → .mcp.json의 PUPPETEER_EXECUTABLE_PATH를 이 컴퓨터의 Chrome 경로로 바꾸세요`);
} catch (e) {}

if (issues.length) {
  const text = `Munez 개발 준비 확인: ${issues.length}가지가 빠졌어요\n- ` + issues.join("\n- ");
  process.stdout.write(JSON.stringify({
    systemMessage: text,
    hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: text }
  }));
}
process.exit(0);
