// 앱의 TypeScript 소스(src/**)를 테스트에서 바로 불러오기 (jiti: 이미 설치된 패키지에 포함되어 있음)
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(here, "../..");
const require = createRequire(import.meta.url);

let jiti = null;

/** 예: await importApp("src/lib/history/merge.ts") */
export async function importApp(relativePath) {
  if (!jiti) {
    let createJiti;
    try {
      ({ createJiti } = require("jiti"));
    } catch {
      throw new Error("jiti를 찾지 못했습니다. imyong-coach 폴더에서 npm install을 먼저 실행하세요.");
    }
    jiti = createJiti(import.meta.url, {
      alias: {
        "@/": `${path.join(ROOT, "src")}/`,
        // 서버 전용 표시 패키지는 테스트에서는 빈 모듈로
        "server-only": path.join(here, "empty.cjs"),
      },
      interopDefault: true,
    });
  }
  return jiti.import(path.join(ROOT, relativePath));
}
