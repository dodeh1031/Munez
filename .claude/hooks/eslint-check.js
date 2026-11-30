// PostToolUse 훅: index.html / sw.js 를 고친 직후 ESLint로 검사한다.
// 오류(error)가 있으면 exit 2 → Claude에게 전달되어 바로 고치게 된다. 경고(warning)는 막지 않는다.
// ESLint가 설치되지 않았으면 조용히 넘어간다. 문법 검사는 check-web.js가 따로 한다.
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

let input = {};
try { input = JSON.parse(fs.readFileSync(0, "utf8") || "{}"); } catch (e) { process.exit(0); }
const file = (input.tool_input || {}).file_path || "";
const norm = file.replace(/\\/g, "/");
if (!/(^|\/)(index\.html|sw\.js)$/i.test(norm) || /\/(build|node_modules)\//.test(norm)) process.exit(0);

const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const eslintBin = path.join(root, "node_modules", "eslint", "bin", "eslint.js");
if (!fs.existsSync(eslintBin)) process.exit(0);

const r = spawnSync(process.execPath, [eslintBin, "--format", "json", file], { cwd: root, encoding: "utf8", timeout: 25000 });
let results;
try { results = JSON.parse(r.stdout); } catch (e) { process.exit(0); } // ESLint 자체가 실패하면 편집을 막지 않는다

const errors = [];
for (const res of results) for (const m of res.messages)
  if (m.severity === 2) errors.push(`${path.basename(res.filePath)}:${m.line}:${m.column}  ${m.message}  (${m.ruleId || "parse"})`);
if (errors.length) {
  console.error(`ESLint 오류 ${errors.length}개. 고치세요:\n` + errors.slice(0, 20).join("\n") +
    (errors.length > 20 ? `\n… 외 ${errors.length - 20}개` : ""));
  process.exit(2);
}
process.exit(0);
