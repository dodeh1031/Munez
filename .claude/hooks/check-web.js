// PostToolUse 훅: index.html / sw.js / manifest.webmanifest 를 고친 직후 문법을 검사한다.
// 린터가 없는 프로젝트라 Node 내장 파서(vm.Script, JSON.parse)를 린터 대신 쓴다.
// 오류가 있으면 exit 2 → stderr 내용이 Claude에게 전달되어 바로 고치게 된다.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

let input = {};
try { input = JSON.parse(fs.readFileSync(0, "utf8") || "{}"); } catch (e) { process.exit(0); }

const file = (input.tool_input && input.tool_input.file_path) || "";
if (!file) process.exit(0);
const norm = file.replace(/\\/g, "/");
const name = path.basename(norm).toLowerCase();
if (!["index.html", "sw.js", "manifest.webmanifest"].includes(name)) process.exit(0);
if (/\/build\//.test(norm)) process.exit(0); // 안드로이드 빌드 복사본은 검사하지 않음

let text;
try { text = fs.readFileSync(file, "utf8"); } catch (e) { process.exit(0); }

const errors = [];
const lineAt = (offset) => text.slice(0, offset).split("\n").length;
const brief = (e) => String(e.stack || e).split("\n").slice(0, 5).join("\n");

if (name === "manifest.webmanifest") {
  try { JSON.parse(text); } catch (e) { errors.push("manifest.webmanifest JSON 오류: " + e.message); }
} else if (name === "sw.js") {
  try { new vm.Script(text, { filename: "sw.js" }); } catch (e) { errors.push(brief(e)); }
} else {
  const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(text))) {
    const attrs = m[1];
    if (/\bsrc\s*=/i.test(attrs)) continue; // 외부 스크립트는 건너뜀
    const type = (attrs.match(/\btype\s*=\s*["']?([^"'\s>]+)/i) || [])[1];
    if (type && !/^(text|application)\/javascript$/i.test(type)) continue; // module, JSON 등은 건너뜀
    const codeStart = m.index + m[0].indexOf(">") + 1;
    try {
      new vm.Script(m[2], { filename: norm.endsWith("index.html") ? "index.html" : name, lineOffset: lineAt(codeStart) - 1 });
    } catch (e) { errors.push(brief(e)); }
  }
}

if (errors.length) {
  console.error("문법 오류가 있어요. 이대로면 앱이 통째로 멈춰요. 바로 고치세요:\n\n" + errors.join("\n\n"));
  process.exit(2);
}
process.exit(0);
