#!/usr/bin/env node
// 실제 Gemini 점검 (비용 발생! 기본 Hydrogen, 4~5번 호출 ≈ 1달러 미만)
//   node e2e/real-smoke.mjs --yes [--assets <폴더>] [--model gemini-4-hydrogen]
// <폴더>에 demo.mp4(수업실연) · practice.mp4(다시 연습) · interview.mp4(심층면접)가 있으면 사용하고,
// 없으면 e2e/.assets/real/ 에 합성 음성(espeak-ng) + 슬라이드로 만들어 씁니다(사람이 나오지 않음).
// espeak-ng가 없으면 e2e/.assets/test-40s.mp4(색 막대 + 삐 소리)로 대신합니다. 사람이 나오는 영상은 쓰지 마세요.
// API 키: 환경 변수 GEMINI_API_KEY, 또는 클라우드 환경의 네트워크 비밀값(x-goog-api-key)으로 프록시가 넣어 줌.
import { execFileSync, spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { ensureAssets } from "./lib/assets.mjs";
import { ROOT } from "./lib/load-ts.mjs";

const args = process.argv.slice(2);
if (!args.includes("--yes")) {
  console.error("실제 Gemini를 호출해 비용이 듭니다. 진행하려면 --yes 를 붙이세요.");
  process.exit(2);
}
const argValue = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : null;
};
const assetDir = argValue("--assets");
const model = argValue("--model") ?? "gemini-4-hydrogen";
const PORT = Number(process.env.E2E_REAL_PORT || 3200);
const BASE = `http://localhost:${PORT}`;
const OUT = path.join(ROOT, "e2e", ".output", "real");
fs.mkdirSync(OUT, { recursive: true });

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const report = { model, startedAt: new Date().toISOString(), steps: [] };
const log = (...a) => console.log(...a);

async function step(name, fn) {
  const started = Date.now();
  log(`\n▶ ${name}`);
  try {
    const detail = await fn();
    report.steps.push({ name, ok: true, sec: Math.round((Date.now() - started) / 1000), detail });
    log(`  ✓ ${JSON.stringify(detail).slice(0, 600)}`);
  } catch (err) {
    report.steps.push({ name, ok: false, sec: Math.round((Date.now() - started) / 1000), error: String(err?.message ?? err) });
    log(`  ✗ ${err?.message ?? err}`);
  }
}

/** 한국어 합성 음성 + 슬라이드 영상 (수업실연은 일부러 닫힌 발문·기다림 없음·막연한 칭찬을 넣음) */
const SCRIPTS = {
  demo: {
    title: "국어 · 인사말 수업 (수업실연)",
    text: `안녕하세요 여러분. 오늘은 친구를 만났을 때 하는 인사말을 배워 볼 거예요. 알겠죠? 자, 오늘 공부할 내용 알겠죠? 좋아요.
그럼 바로 시작할게요. 친구를 만나면 안녕 하고 인사해요. 따라 해 보세요. 안녕. 잘했어요. 잘했어요.
이번에는 모둠 활동이에요. 짝꿍이랑 인사를 해 보세요. 빨리빨리 해 보세요. 다 했나요? 다 했죠? 잘했어요.
민수야 자리에 앉아 볼까요? 자리에 앉아요.
그럼 오늘 배운 것을 정리해 볼게요. 오늘은 인사말을 배웠어요. 알겠죠? 다음 시간에는 헤어질 때 하는 인사를 배울 거예요. 수고했어요.`,
  },
  practice: {
    title: "다시 연습 · 도입 발문",
    text: `여러분, 친구를 처음 만나면 어떤 말로 인사할 수 있을까요? (잠시 기다림)
말로 해도 좋고, 그림 카드를 골라도 좋아요.
학생 에이는 손을 흔들어 인사했구나. 웃으면서 손을 흔드니까 친구가 정말 반가워하겠어요.
학생 비는 안녕 카드를 골랐네요. 카드를 친구에게 보여 주면서 인사해 볼까요?`,
  },
  interview: {
    title: "심층면접 · 구상형 1번",
    text: `네, 답변드리겠습니다. 저는 통합학급 담임교사와의 협력이 가장 중요하다고 생각합니다.
첫째, 학기 초에 학생의 특성과 지원 방법을 공유하겠습니다. 둘째, 정기적으로 협의하여 수업 참여 방법을 함께 정하겠습니다.
예를 들어 국어 시간에는 그림 카드를 활용할 수 있도록 미리 자료를 제공하겠습니다. 이상입니다.`,
  },
};
const FONTS = ["/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc", "/usr/share/fonts/truetype/nanum/NanumGothic.ttf", "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"];

function makeSpeechVideos() {
  const dir = path.join(ROOT, "e2e", ".assets", "real");
  const out = Object.fromEntries(Object.keys(SCRIPTS).map((k) => [k, path.join(dir, `${k}.mp4`)]));
  if (Object.values(out).every((f) => fs.existsSync(f))) return out;
  try {
    execFileSync("espeak-ng", ["--version"], { stdio: "ignore" });
  } catch {
    log("· espeak-ng가 없어 색 막대 영상으로 대신합니다 (apt-get install -y espeak-ng 로 설치하면 한국어 음성 영상을 만듦)");
    return null;
  }
  fs.mkdirSync(dir, { recursive: true });
  const font = FONTS.find((f) => fs.existsSync(f));
  for (const [key, { title, text }] of Object.entries(SCRIPTS)) {
    const txt = path.join(dir, `${key}.txt`);
    const wav = path.join(dir, `${key}.wav`);
    fs.writeFileSync(txt, text);
    execFileSync("espeak-ng", ["-v", "ko", "-s", "150", "-p", "45", "-f", txt, "-w", wav]);
    const draw = font ? `drawtext=fontfile=${font}:text='${title}':fontsize=54:fontcolor=0x1e293b:x=(w-text_w)/2:y=280` : "null";
    execFileSync("ffmpeg", [
      "-v", "error", "-y", "-f", "lavfi", "-i", "color=c=0xf8fafc:s=1280x720:r=15", "-i", wav, "-vf", draw,
      "-shortest", "-c:v", "libx264", "-preset", "veryfast", "-crf", "28", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "64k", out[key],
    ]);
  }
  log(`· 한국어 음성 테스트 영상을 만들었어요: ${dir}`);
  return out;
}

async function main() {
  const assets = await ensureAssets(chromium);
  const speech = assetDir ? null : makeSpeechVideos();
  const pick = (name) =>
    assetDir && fs.existsSync(path.join(assetDir, name)) ? path.join(assetDir, name) : (speech?.[name.replace(".mp4", "")] ?? assets.video);
  const videos = { demo: pick("demo.mp4"), practice: pick("practice.mp4"), interview: pick("interview.mp4") };

  // 실사용 빌드가 최신인지 확인
  if (spawnSync(process.execPath, ["scripts/build-stamp.mjs", "build-check"], { cwd: ROOT }).status !== 0) {
    log("· 빌드합니다…");
    if (spawnSync(process.execPath, [require.resolve("next/dist/bin/next"), "build"], { cwd: ROOT, stdio: "inherit" }).status !== 0) throw new Error("빌드 실패");
    spawnSync(process.execPath, ["scripts/build-stamp.mjs", "build-write"], { cwd: ROOT });
  }
  const logFile = fs.openSync(path.join(OUT, "next-start.log"), "w");
  const server = spawn(process.execPath, [require.resolve("next/dist/bin/next"), "start", "-H", "127.0.0.1", "-p", String(PORT)], {
    cwd: ROOT,
    stdio: ["ignore", logFile, logFile],
    env: { ...process.env, GEMINI_API_KEY: process.env.GEMINI_API_KEY || "key-from-proxy", GEMINI_BASE_URL: "", GEMINI_MODEL: model, GEMINI_MOCK: "" },
  });
  const browser = await chromium.launch();
  try {
    for (let i = 0; i < 60; i++) {
      try {
        if ((await fetch(`${BASE}/api/gemini/config`)).ok) break;
      } catch {}
      await new Promise((r) => setTimeout(r, 1000));
    }
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const pageErrors = [];
    page.on("pageerror", (e) => pageErrors.push(String(e)));
    page.on("dialog", (d) => void d.accept());
    const visible = (sel) => page.locator(`${sel} >> visible=true`);
    const waitDone = async () => {
      await page.waitForURL("**/report");
      await Promise.race([
        page.waitForSelector("text=AI 분석 완료", { timeout: 6 * 60 * 1000 }),
        page.waitForSelector("text=분석 중 문제가 생겼어요", { timeout: 6 * 60 * 1000 }).then(async () => {
          throw new Error((await visible('[role=alert]:has-text("분석 중 문제가 생겼어요")').innerText()).slice(0, 400));
        }),
      ]);
      const card = await page.locator("text=AI 분석 완료").locator("xpath=../..").innerText();
      return card.replace(/\s+/g, " ").slice(0, 200);
    };
    const tabTexts = async (name) => {
      await visible(`[role=tab]:has-text("${name}")`).click();
      return visible("#report-panel").innerText().catch(() => "");
    };

    let firstRecordTitle = "";
    await step("1. 수업실연 분석 (문제 글 + PDF 문제지 + 제한 시간)", async () => {
      await page.goto(`${BASE}/`);
      await page.fill("#prompt-text", "초등 3~4학년군 국어, 학습목표: 상황에 맞는 인사말을 할 수 있다.\n[조건] ① AAC(그림 카드)를 활용할 것 ② 모둠 활동을 포함할 것 ③ 행동지원 전략을 시연할 것");
      await page.setInputFiles('input[type=file][accept*="application/pdf"]', assets.pdf);
      await page.getByRole("spinbutton", { name: "수업실연 제한 시간" }).fill("10");
      await page.setInputFiles('input[type=file][accept^="video"]', videos.demo);
      await visible(`text=${path.basename(videos.demo)}`).first().waitFor();
      await visible('button:has-text("AI 분석 시작")').click();
      const card = await waitDone();
      await page.screenshot({ path: path.join(OUT, "1-demo-report.png") });
      const seg = await tabTexts("구간 피드백");
      const flow = await tabTexts("수업 흐름");
      const alt = await tabTexts("대체 발문");
      await visible('[role=tab]:has-text("종합")').click();
      firstRecordTitle = path.basename(videos.demo);
      return {
        card,
        segments: (seg.match(/이 장면 다시 연습/g) || []).length,
        criticalScenes: (seg.match(/반드시 보완/g) || []).length,
        flowSummary: (flow.match(/○ 했음 \d+ · △ 부분적으로 \d+ · × 빠짐 \d+/) || [""])[0],
        alternatives: (alt.match(/제안 \d+/g) || []).length,
        summary: (await visible("#report-panel").innerText()).replace(/\s+/g, " ").slice(0, 300),
      };
    });

    await step("2. 구간 다시 연습 (첫 보완 장면)", async () => {
      await visible('[role=tab]:has-text("구간 피드백")').click();
      await visible('button:has-text("이 장면 다시 연습")').first().click();
      await page.waitForURL("**/practice");
      await visible('[role=tab]:has-text("파일로 올리기")').click();
      await page.setInputFiles('input[type=file][accept^="video"]', videos.practice);
      await page.locator('video[aria-label="이번 연습 영상"]').waitFor();
      await visible('button:has-text("AI로 확인하기")').click();
      const result = visible('section[aria-label="확인 결과"]');
      await Promise.race([
        result.waitFor({ timeout: 4 * 60 * 1000 }),
        page.waitForSelector("p[role=alert]", { timeout: 4 * 60 * 1000 }).then(async () => {
          throw new Error(await page.locator("p[role=alert]").first().innerText());
        }),
      ]);
      await page.screenshot({ path: path.join(OUT, "2-practice.png"), fullPage: true });
      return { result: (await result.innerText()).replace(/\s+/g, " ").slice(0, 500) };
    });

    await step("3. 같은 문제 다시 분석 중 창 닫기 → 결과 복구 (지난 피드백 비교 포함)", async () => {
      await page.goto(`${BASE}/`);
      await page.fill("#prompt-text", "초등 3~4학년군 국어, 학습목표: 상황에 맞는 인사말을 할 수 있다.\n[조건] ① AAC(그림 카드)를 활용할 것 ② 모둠 활동을 포함할 것 ③ 행동지원 전략을 시연할 것");
      await page.setInputFiles('input[type=file][accept^="video"]', videos.demo);
      await visible("text=같은 문제로 연습한 기록을 찾아 골라 두었어요").waitFor({ timeout: 20000 });
      await visible('button:has-text("AI 분석 시작")').click();
      await page.waitForURL("**/report");
      await page.waitForFunction(() => localStorage.getItem("imyong-coach:pending-analysis"), null, { timeout: 3 * 60 * 1000 });
      const pending = await page.evaluate(() => JSON.parse(localStorage.getItem("imyong-coach:pending-analysis")));
      await page.waitForTimeout(3000);
      await page.close({ runBeforeUnload: false });
      const p2 = await ctx.newPage();
      p2.on("pageerror", (e) => pageErrors.push(String(e)));
      await p2.goto(`${BASE}/history`);
      await p2.locator("text=창이 닫힌 동안 끝난 AI 분석 결과를 기록에 저장했어요").waitFor({ timeout: 7 * 60 * 1000 });
      const rec = await p2.evaluate(
        (id) =>
          new Promise((res) => {
            const q = indexedDB.open("imyong-coach");
            q.onsuccess = () => {
              const g = q.result.transaction("records").objectStore("records").get(id);
              g.onsuccess = () => res(g.result);
            };
          }),
        pending.jobId,
      );
      await p2.screenshot({ path: path.join(OUT, "3-recovered.png") });
      return {
        recovered: Boolean(rec),
        followUpItems: rec?.report?.followUp?.items?.map((i) => i.status) ?? null,
        followUpSummary: rec?.report?.followUp?.summary?.slice(0, 200) ?? null,
        model: rec?.meta?.model,
      };
    });

    await step("4. 심층면접 분석 (평가원 10분형)", async () => {
      const p3 = await ctx.newPage();
      p3.on("pageerror", (e) => pageErrors.push(String(e)));
      p3.on("dialog", (d) => void d.accept());
      const v = (sel) => p3.locator(`${sel} >> visible=true`);
      await p3.goto(`${BASE}/`);
      await v('label:has-text("심층면접")').first().click();
      await p3.fill("#prompt-text", "[구상형 1] 통합학급 담임교사와 협력하여 장애학생의 수업 참여를 높이는 방안을 두 가지 말하시오.");
      await v('button:has-text("평가원 10분형")').click();
      await p3.setInputFiles('input[type=file][accept^="video"]', videos.interview);
      await v(`text=${path.basename(videos.interview)}`).first().waitFor();
      await v('button:has-text("AI 분석 시작")').click();
      await p3.waitForURL("**/report");
      await Promise.race([
        p3.waitForSelector("text=AI 분석 완료", { timeout: 6 * 60 * 1000 }),
        p3.waitForSelector("text=분석 중 문제가 생겼어요", { timeout: 6 * 60 * 1000 }).then(async () => {
          throw new Error((await v("[role=alert]").first().innerText()).slice(0, 400));
        }),
      ]);
      await p3.screenshot({ path: path.join(OUT, "4-interview.png") });
      const card = await p3.locator("text=AI 분석 완료").locator("xpath=../..").innerText();
      await v('[role=tab]:has-text("스터디 양식")').click();
      const form = await v('section:has(h2:text("스터디 양식"))').innerText();
      return { card: card.replace(/\s+/g, " ").slice(0, 200), studyFormRows: (form.match(/[상중하]/g) || []).length };
    });

    report.pageErrors = pageErrors;
    void firstRecordTitle;
  } finally {
    await browser.close();
    server.kill("SIGTERM");
    report.finishedAt = new Date().toISOString();
    fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 2));
    log(`\n결과: ${report.steps.filter((s) => s.ok).length}/${report.steps.length} 통과 · ${path.join(OUT, "report.json")}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
