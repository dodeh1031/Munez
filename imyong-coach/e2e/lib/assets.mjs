// 테스트용 파일 만들기 (저장소에 큰 파일을 넣지 않도록 처음 실행할 때 e2e/.assets 에 생성)
//  - test-40s.mp4      : 40초 1280×720 영상 + 소리 (ffmpeg 필요)
//  - photo-page1.jpg   : 3000×4000 큰 사진 (첨부 시 줄이는지 확인)
//  - capture-page2.png : 화면 캡처처럼 작은 PNG
//  - sheet.pdf         : 문제지 PDF (Chromium으로 생성)
//  - notes.txt         : 첨부할 수 없는 형식
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./load-ts.mjs";

export const ASSET_DIR = path.join(ROOT, "e2e", ".assets");

function ffmpeg(args) {
  try {
    execFileSync("ffmpeg", ["-v", "error", "-y", ...args], { stdio: ["ignore", "ignore", "pipe"] });
  } catch (err) {
    if (err.code === "ENOENT") throw new Error("테스트 영상을 만들려면 ffmpeg가 필요합니다 (예: apt-get install -y ffmpeg).");
    throw err;
  }
}

export async function ensureAssets(chromium) {
  fs.mkdirSync(ASSET_DIR, { recursive: true });
  const p = (name) => path.join(ASSET_DIR, name);
  const missing = (name) => !fs.existsSync(p(name)) || fs.statSync(p(name)).size === 0;

  if (missing("test-40s.mp4")) {
    console.log("  · 테스트 영상 만드는 중 (10초 정도)…");
    ffmpeg([
      "-f", "lavfi", "-i", "testsrc2=size=1280x720:rate=30",
      "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=48000",
      "-t", "40", "-c:v", "libx264", "-preset", "veryfast", "-crf", "30", "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-b:a", "64k", "-movflags", "+faststart", p("test-40s.mp4"),
    ]);
  }
  if (missing("photo-page1.jpg")) {
    ffmpeg(["-f", "lavfi", "-i", "color=c=0xdddddd:s=3000x4000,noise=alls=40:allf=u", "-frames:v", "1", "-q:v", "3", p("photo-page1.jpg")]);
  }
  if (missing("capture-page2.png")) {
    ffmpeg(["-f", "lavfi", "-i", "testsrc=size=640x800", "-frames:v", "1", p("capture-page2.png")]);
  }
  if (missing("notes.txt")) fs.writeFileSync(p("notes.txt"), "hello test\n");
  if (missing("sheet.pdf")) {
    const browser = await chromium.launch();
    const page = await browser.newPage();
    await page.setContent(
      "<h1>수업 조건</h1><p>① AAC를 활용할 것 ② 모둠 활동을 포함할 것</p><h2>학생 특성</h2><p>학생 A: 구어 가능 / 학생 B: AAC 사용</p>",
    );
    await page.pdf({ path: p("sheet.pdf"), format: "A4" });
    await browser.close();
  }

  return {
    video: p("test-40s.mp4"),
    photo: p("photo-page1.jpg"),
    png: p("capture-page2.png"),
    pdf: p("sheet.pdf"),
    txt: p("notes.txt"),
    oldBackup: path.join(ROOT, "e2e", "fixtures", "old-format-backup.json"),
    dir: ASSET_DIR,
  };
}
