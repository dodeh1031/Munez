// 안드로이드 검사 훅 (두 가지 모드)
//   mark : PostToolUse — android/ 아래 .kt/.kts/.xml 을 고치면 "검사 필요" 표시만 남긴다 (즉시 끝남)
//   run  : Stop        — 표시가 있을 때만, 턴이 끝나는 시점에 한 번 Kotlin 컴파일 + Android Lint 실행
// Gradle은 느려서 편집마다 돌리지 않고 턴당 한 번만 돌린다.
// 표시 파일은 OS 임시 폴더에 두므로 프로젝트에 아무 파일도 생기지 않는다.
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { spawnSync } = require("child_process");

const mode = process.argv[2];
let input = {};
try { input = JSON.parse(fs.readFileSync(0, "utf8") || "{}"); } catch (e) {}

const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
const key = crypto.createHash("md5").update(path.resolve(root).toLowerCase()).digest("hex").slice(0, 10);
const flag = path.join(os.tmpdir(), `claude-android-dirty-${key}`);

if (mode === "mark") {
  const file = ((input.tool_input || {}).file_path || "").replace(/\\/g, "/");
  if (/(^|\/)android\//.test(file) && !/\/build\//.test(file) && /\.(kt|kts|xml)$/i.test(file)) {
    fs.writeFileSync(flag, file);
  }
  process.exit(0);
}

if (mode === "run") {
  if (!fs.existsSync(flag)) process.exit(0);
  if (input.stop_hook_active) process.exit(0); // 이미 한 번 막았으면 무한 반복하지 않음 (표시는 남겨 다음 턴에 다시 검사)

  const env = Object.assign({}, process.env);
  const isWin = process.platform === "win32";
  const androidDir = path.join(root, "android");
  // Android Studio와 같은 JDK를 쓴다: android/.gradle/config.properties 의 java.home (Gradle JDK 설정)
  // Android Studio 내장 JBR 대신, 이 프로젝트에 지정된 Gradle JDK(지금은 21)를 써서 CI와 결과를 맞춘다.
  try {
    const props = fs.readFileSync(path.join(androidDir, ".gradle", "config.properties"), "utf8");
    const m = props.match(/^java\.home=(.+)$/m);
    if (m) env.JAVA_HOME = m[1].trim().replace(/\\(.)/g, "$1");
  } catch (e) { /* 설정이 없으면 기존 JAVA_HOME 사용 */ }
  // 절대 경로로 부른다 (현재 폴더의 실행 파일을 찾지 않도록 설정된 환경이 있음)
  const gradlew = path.join(androidDir, isWin ? "gradlew.bat" : "gradlew");
  const r = spawnSync(isWin ? `"${gradlew}"` : gradlew,
    [":app:compileDebugKotlin", ":app:lintDebug", "--console=plain", "-q"],
    { cwd: androidDir, env, shell: isWin, timeout: 540000 });

  if (r.status === 0) { fs.unlinkSync(flag); process.exit(0); }

  // Windows 한글 메시지(CP949)가 깨지지 않게 디코딩
  const dec = (b) => {
    if (!b) return "";
    const u = b.toString("utf8");
    return u.includes("�") ? new TextDecoder("euc-kr").decode(b) : u;
  };
  const tail = `${dec(r.stdout)}\n${dec(r.stderr)}${r.error ? "\n" + r.error.message : ""}`
    .trim().split(/\r?\n/).slice(-40).join("\n");
  console.error("안드로이드 검사 실패 (Kotlin 컴파일 또는 Android Lint 오류). 고친 뒤 마무리하세요:\n\n" + tail +
    "\n\n전체 리포트: android/app/build/reports/lint-results-debug.html");
  process.exit(2);
}

process.exit(0);
