// 시작하기.bat 도우미: "다시 설치해야 하나?", "다시 준비(빌드)해야 하나?"를 판단합니다.
//   node scripts/build-stamp.mjs deps-check   → package-lock.json이 마지막 설치 때와 같으면 0, 다르면 1
//   node scripts/build-stamp.mjs deps-write   → 설치를 마친 뒤 기록
//   node scripts/build-stamp.mjs build-check  → 소스가 마지막 빌드 때와 같고 빌드 결과가 있으면 0, 아니면 1
//   node scripts/build-stamp.mjs build-write  → 빌드를 마친 뒤 기록
// 파일 내용으로 비교하므로 ZIP을 새로 풀어 수정 시각이 바뀌어도 내용이 같으면 다시 하지 않습니다.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const DEPS_STAMP = join(root, "node_modules", ".imyong-deps");
const BUILD_STAMP = join(root, ".next", "imyong-build-stamp");
const BUILD_INPUTS = ["src", "public", "package.json", "package-lock.json", "next.config.ts", "tsconfig.json", "postcss.config.mjs"];
// postinstall이 만드는 파일(ffmpeg)은 빼고 비교
const SKIP = new Set([join(root, "public", "ffmpeg")]);

function addFile(hash, file) {
  hash.update(relative(root, file).split(sep).join("/"));
  hash.update("\0");
  hash.update(readFileSync(file));
  hash.update("\0");
}

function walk(hash, path) {
  if (SKIP.has(path) || !existsSync(path)) return;
  const st = statSync(path);
  if (st.isFile()) return addFile(hash, path);
  for (const name of readdirSync(path).sort()) walk(hash, join(path, name));
}

function digest(inputs) {
  const hash = createHash("sha256");
  for (const input of inputs) walk(hash, join(root, input));
  return hash.digest("hex");
}

const read = (file) => (existsSync(file) ? readFileSync(file, "utf8").trim() : "");
const write = (file, value) => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, value + "\n");
};

const depsHash = () => digest(["package-lock.json"]);
const buildHash = () => digest(BUILD_INPUTS);

const cmd = process.argv[2];
switch (cmd) {
  case "deps-check":
    process.exit(read(DEPS_STAMP) === depsHash() ? 0 : 1);
    break;
  case "deps-write":
    write(DEPS_STAMP, depsHash());
    break;
  case "build-check":
    process.exit(existsSync(join(root, ".next", "BUILD_ID")) && read(BUILD_STAMP) === buildHash() ? 0 : 1);
    break;
  case "build-write":
    write(BUILD_STAMP, buildHash());
    break;
  default:
    console.error("사용법: node scripts/build-stamp.mjs deps-check|deps-write|build-check|build-write");
    process.exit(2);
}
