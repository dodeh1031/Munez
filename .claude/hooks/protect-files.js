// PreToolUse 훅: 빌드 복사본, 캐시, 이 컴퓨터 전용 파일은 고치지 못하게 막는다.
// exit 2 → 편집이 실행되지 않고, stderr 이유가 Claude에게 전달된다.
const fs = require("fs");

let input = {};
try { input = JSON.parse(fs.readFileSync(0, "utf8") || "{}"); } catch (e) { process.exit(0); }

const file = ((input.tool_input || {}).file_path || "").replace(/\\/g, "/");
if (!file) process.exit(0);

const rules = [
  [/(^|\/)android\/(app\/)?build\//i, "빌드할 때 syncWeb이 자동으로 만드는 복사본이에요. 다음 빌드 때 덮여 사라지니 루트의 원본(index.html, sw.js 등)을 고치세요."],
  [/(^|\/)android\/\.(gradle|kotlin)\//i, "Gradle/Kotlin 캐시 폴더예요. 손으로 고칠 파일이 아니에요."],
  [/(^|\/)android\/local\.properties$/i, "이 컴퓨터의 SDK 경로만 담긴 파일이에요. 고치지 마세요."],
  [/(^|\/)\.idea\//i, "Android Studio가 관리하는 설정 폴더예요."],
];

for (const [re, why] of rules) {
  if (re.test(file)) {
    console.error(`편집 차단: ${file}\n${why}`);
    process.exit(2);
  }
}
process.exit(0);
