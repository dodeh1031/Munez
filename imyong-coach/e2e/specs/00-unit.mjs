// 화면 없이 바로 확인하는 순수 함수 점검 (몇 초)
import { importApp } from "../lib/load-ts.mjs";

export const title = "순수 함수: 합치기·변화표·오류 정보·응답 보정";
export const needsApp = false;

const rec = (id, { createdAt = "2026-11-01T00:00:00.000Z", updatedAt, mode = "demo", promptText = "", report } = {}) => ({
  id,
  version: 1,
  createdAt,
  ...(updatedAt ? { updatedAt } : {}),
  mode,
  title: id,
  promptText,
  durationSec: 40,
  report,
  meta: null,
  hasVideo: true,
  source: "local",
});

export default async function run(t) {
  const { SAMPLE_REPORTS } = await importApp("src/lib/mock/sampleReport.ts");
  const demo = SAMPLE_REPORTS.demo;

  t.step("1. 기록 합치기 (학교·집 동기화)");
  const merge = await importApp("src/lib/history/merge.ts");
  const local = [rec("a", { report: demo }), rec("b", { report: demo }), rec("c", { report: demo })];
  const incoming = [
    rec("a", { report: demo, updatedAt: "2026-11-05T00:00:00.000Z" }), // 더 최근에 고침
    rec("b", { report: demo }), // 같음
    rec("d", { report: demo }), // 새 기록
  ];
  const plan = merge.planMerge(local, incoming, { tombstones: [{ id: "c", deletedAt: "2026-11-02T00:00:00.000Z" }] });
  t.ok(plan.add.map((r) => r.id).join() === "d" && plan.add[0].hasVideo === false && plan.add[0].source === "imported", "new record added without video");
  t.ok(plan.update.map((r) => r.id).join() === "a" && plan.update[0].hasVideo === true, "newer edit wins, local video flag kept");
  t.ok(plan.remove.join() === "c" && plan.unchanged === 1, "tombstone removes c, b unchanged");
  const revived = merge.pruneTombstones([rec("c", { report: demo, updatedAt: "2026-11-03T00:00:00.000Z" })], [{ id: "c", deletedAt: "2026-11-02T00:00:00.000Z" }]);
  t.ok(revived.length === 0, "tombstone pruned when record edited after deletion");
  t.ok(merge.syncSignature(local, []) === merge.syncSignature([...local].reverse(), []), "sync signature ignores order");

  t.step("2. 세부 기준별 변화표 계산");
  const { buildCriterionTrend, trendHighlights, sortTrendRows } = await importApp("src/lib/history/criterionTrend.ts");
  const { getRubric } = await importApp("src/lib/rubrics/index.ts");
  const withScore = (score, drop) => {
    const r = structuredClone(demo);
    r.scores.operation.questioning.score = score;
    if (drop) delete r.scores.special.supportStaff;
    return r;
  };
  const trendRecords = [rec("r1", { report: withScore(2, true) }), rec("r2", { report: withScore(2) }), rec("r3", { report: withScore(1) })];
  const rows = buildCriterionTrend(getRubric("demo"), trendRecords);
  const q = rows.find((r) => r.key === "operation.questioning");
  t.ok(q.values.join() === "2,2,1" && q.persistentWeak && q.change === -1 && q.recentChange === -1, "questioning: 2→2→1 persistent weak");
  t.ok(rows.find((r) => r.key === "special.supportStaff").values[0] === null, "missing criterion in old record → null");
  t.ok(trendHighlights(rows).weak.some((r) => r.key === "operation.questioning"), "highlights list it as weak");
  t.ok(sortTrendRows(rows, "weakFirst")[0].key === "operation.questioning", "weak-first sort puts it on top");

  t.step("3. 오류 정보: 키 가림 · 개인 정보 제외");
  const { redactSecrets } = await importApp("src/lib/redact.ts");
  const leaked = "bad key AIzaSyFAKE_KEY_1234567890abcdefXYZ at https://x.test/v1?key=SECRET&y=1 Authorization: Bearer abc.def";
  const red = redactSecrets(leaked);
  t.ok(!/AIzaSy|SECRET|abc\.def/.test(red) && red.includes("[API 키 숨김]"), `redacted: ${red}`);
  const { buildErrorInfo, describeBrowser } = await importApp("src/lib/errorReport.ts");
  t.ok(describeBrowser("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Whale/4.29 Safari/537.36") === "Whale 4 · Windows 10/11", "Naver Whale detected before Chrome");
  const info = buildErrorInfo(
    {
      at: new Date(2026, 10, 28, 14, 3),
      code: "BAD_REQUEST",
      message: `Gemini가 요청을 거부했습니다: ${leaked}`,
      detail: `HTTP 400 · ApiError · ${leaked}`,
      step: "analyze",
      progress: 0.4,
      lastStatus: null,
      elapsedSec: 12,
      mode: "demo",
      model: "gemini-4-hydrogen",
      video: { durationSec: 40, size: 1000, type: "video/mp4", source: "upload", width: 1280, height: 720 },
      processed: null,
      attachments: { images: 1, pdfs: 1 },
      hasTimeLimits: true,
      compare: false,
      hasRequests: true,
    },
    { runMode: "실사용 모드 (npm start)", origin: "http://localhost:3000", browser: "Chrome 131 · Windows 10/11", builtAt: "2026-11-28 13:00" },
  );
  t.ok(!/AIzaSy|SECRET/.test(info) && info.includes("단계: AI 분석 (진행 40%)") && info.includes("첨부 문제지: 사진 1 · PDF 1"), "error info: step, attachments, no secrets");
  t.ok(info.includes("(내용은 안내 문구와 같음)"), "duplicate raw text collapsed");

  t.step("4. 지난 피드백 비교: 같은 문제 찾기 · 집중할 점");
  const followUp = await importApp("src/lib/followUp.ts");
  const P = "초등 3~4학년군 국어, 학습목표: 상황에 맞는 인사말을 할 수 있다. [조건] ① AAC를 활용할 것";
  t.ok(followUp.promptSimilarity(P, `${P} `) === 1 && followUp.promptSimilarity(P, "완전히 다른 수학 문제입니다 분수의 덧셈") < 0.3, "prompt similarity");
  const prev = [rec("old", { createdAt: "2026-11-01T00:00:00.000Z", promptText: P, report: demo }), rec("other", { createdAt: "2026-11-02T00:00:00.000Z", promptText: "수학 분수", report: demo })];
  t.ok(followUp.suggestPreviousRecord(prev, "demo", `${P}.`)?.id === "old", "suggests the same-problem record");
  const top = followUp.pickPriorities(demo, 3);
  t.ok(top.length === 3 && top[0].label === "반드시 보완", `priorities: ${top.map((p) => p.label).join(" | ")}`);

  t.step("5. 모델 응답 보정 (형식이 조금 어긋나도 받아들임)");
  const { toReport, parseModelJson } = await importApp("src/lib/gemini/server/normalize.ts");
  const raw = structuredClone(demo);
  delete raw.mode;
  raw.segments[0].start = "0:00";
  raw.alternatives[0].at = "2:30";
  delete raw.flowChecklist;
  const fixed = toReport(parseModelJson("```json\n" + JSON.stringify(raw) + "\n```"), "demo", 600);
  t.ok(fixed.segments[0].start === "00:00" && fixed.alternatives[0].at === "02:30", "timestamps padded to MM:SS");
  t.ok(Object.values(fixed.flowChecklist).every((v) => v.status === "na"), "missing flow checklist filled with 'na'");

  t.step("6. 문제 보관함: 합치기 · 바뀜 판단 · 이름");
  const pm = await importApp("src/lib/problems/merge.ts");
  const pf = await importApp("src/lib/problems/files.ts");
  const problem = (id, updatedAt, extra = {}) => ({
    id,
    version: 1,
    mode: "demo",
    title: id,
    promptText: "조건",
    timeLimits: { lessonMin: 15, preparedMin: null, instantMin: null, note: "" },
    attachments: [{ hash: "b".repeat(64), name: "sheet.pdf", type: "application/pdf", size: 10, kind: "pdf" }],
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt,
    ...extra,
  });
  const pplan = pm.planProblemMerge(
    [problem("x", "2026-11-02T00:00:00.000Z"), problem("y", "2026-11-02T00:00:00.000Z")],
    [problem("x", "2026-11-03T00:00:00.000Z", { title: "renamed" }), problem("z", "2026-11-01T00:00:00.000Z")],
    [{ id: "y", deletedAt: "2026-11-04T00:00:00.000Z" }],
  );
  t.ok(pplan.update[0]?.title === "renamed" && pplan.add[0]?.id === "z" && pplan.remove.join() === "y", "problem merge: newer rename, new problem, deletion");
  const base = problem("x", "2026-11-02T00:00:00.000Z");
  const same = { promptText: "조건 ", files: [{ name: "sheet.pdf", size: 10, type: "application/pdf" }], timeLimits: { lessonMin: 15, preparedMin: 9, instantMin: null, note: "" } };
  t.ok(!pf.differsFromProblem(base, same), "same input (other-mode time ignored, trailing space) → unchanged");
  t.ok(pf.differsFromProblem(base, { ...same, timeLimits: { ...same.timeLimits, lessonMin: 20 } }) && pf.differsFromProblem(base, { ...same, files: [] }), "time or attachment change → changed");
  t.ok(pf.defaultProblemTitle("\n  첫 줄 제목  \n둘째 줄", [], "demo") === "첫 줄 제목" && pf.defaultProblemTitle("", [{ name: "기출 2024.pdf" }], "demo") === "기출 2024", "default title from first line or file name");

  t.step("7. 구간 다시 연습: 장면 → 대상 · 지시문");
  const ps = await importApp("src/lib/practice/session.ts");
  const pp = await importApp("src/lib/practice/prompt.ts");
  const seg = demo.segments.find((x) => x.sentiment === "critical");
  const target = ps.segmentTarget(seg, getRubric("demo"));
  t.ok(target.key === `seg:${seg.start}-${seg.end}` && target.suggestion === seg.suggestion && (!seg.criterion || target.criterionLabel), "segment → target with criterion label");
  const alt = ps.alternativeTarget(demo.alternatives[0], "demo");
  t.ok(alt.label.startsWith("대체 발문") && alt.original === demo.alternatives[0].original, "alternative → target");
  const user = pp.buildPracticeUser({ mode: "demo", model: null, promptText: "", target, file: { uri: "x", mimeType: "video/mp4" }, durationSec: 75, customInstructions: "" });
  t.ok(user.includes("[지난 피드백]") && user.includes("길이 01:15") && user.includes("(입력 없음)"), "practice prompt has feedback, clip length, empty problem note");
  t.ok(pp.buildPracticeSystem("demo").includes("혼자 하는 시연") && pp.buildPracticeSystem("interview").includes("핵심 → 근거 → 실천"), "mode-specific practice rules");

  t.step("8. 다음 연습 계획: 집중할 기준 · 지난 피드백 · 다시 연습 · 체크리스트");
  const planLib = await importApp("src/lib/plan.ts");
  const mk = (id, day, q, extra = {}) => {
    const r = structuredClone(demo);
    r.scores.operation.questioning.score = q;
    r.segments[0] = { ...r.segments[0], sentiment: "critical", criterion: "operation.questioning", suggestion: `발문 개선 ${id}` };
    return { ...rec(id, { createdAt: `2026-11-${String(day).padStart(2, "0")}T05:00:00.000Z`, report: r }), ...extra };
  };
  const now = Date.parse("2026-11-26T12:00:00.000Z"); // 목요일
  const withFollowUp = mk("p3", 25, 1);
  withFollowUp.report.followUp = { base: { recordId: "p2", createdAt: "2026-11-20T05:00:00.000Z", overall: 60 }, summary: "", items: [{ id: "p1", source: "반드시 보완", point: "닫힌 발문 줄이기", status: "not_yet", evidence: "", at: "" }, { id: "p2", source: "x", point: "칭찬 구체화", status: "improved", evidence: "", at: "" }] };
  const seg0 = ps.segmentTarget(withFollowUp.report.segments[0], getRubric("demo"));
  withFollowUp.practice = [{ id: "a1", targetKey: seg0.key, targetLabel: "도입 발문", createdAt: "2026-11-25T08:00:00.000Z", verdict: "partly", score: 3, summary: "", nextTry: "", model: "m" }];
  const built = planLib.buildPracticePlan([mk("p1", 10, 2), mk("p2", 20, 2), withFollowUp], getRubric("demo"), now);
  t.ok(built.focus[0].key === "operation.questioning" && built.focus[0].persistentWeak && built.focus[0].flagged === 3, "questioning first: persistent weak, flagged 3×");
  t.ok(built.focus[0].scene?.recordId === "p3" && built.focus[0].tip === "발문 개선 p3", "scene + tip from the latest record");
  t.ok(built.unresolved?.items.length === 1 && built.unresolved.items[0].point === "닫힌 발문 줄이기", "unresolved follow-up: not_yet only");
  t.ok(built.practiceAgain.length === 1 && built.practiceAgain[0].verdict === "partly" && built.practiceAgain[0].scene, "scene needing more practice (with target)");
  t.ok(built.week.analyses === 1 && built.week.practices === 1, "this week's counts (Mon start)");
  t.ok(built.checklist.some((c) => c.id === "focus:operation.questioning") && built.checklist.some((c) => c.id.startsWith("followup:")), `checklist: ${built.checklist.map((c) => c.id).join(", ")}`);
  t.ok(planLib.weekKey(now) === "2026-11-23" && planLib.buildPracticePlan([], getRubric("demo"), now) === null, "week key and empty history");

  t.step("9. 점수 안정화 · 모범 피드백 예시");
  const { mergeRuns } = await importApp("src/lib/consistency.ts");
  const runA = structuredClone(demo);
  const runB = structuredClone(demo);
  runA.scores.operation.questioning.score = 2;
  runB.scores.operation.questioning.score = 3;
  runA.scores.operation.feedback.score = 2;
  runB.scores.operation.feedback.score = 4;
  const merged = mergeRuns([runA, runB], getRubric("demo"));
  t.ok(merged.scores.operation.questioning.score === 2.5 && merged.scores.operation.questioning.runs.join() === "2,3", "average to 0.5 steps, runs kept");
  t.ok(merged.scores.operation.feedback.score === 3 && merged.consistency.runs === 2 && merged.consistency.spread.some((x) => x.key === "operation.feedback"), "2-point disagreement listed in spread");
  t.ok(merged.segments[0].title === runA.segments[0].title && mergeRuns([runA], getRubric("demo")).consistency === undefined, "text from first run; single run unchanged");
  const ex = await importApp("src/lib/exemplars.ts");
  const e1 = ex.exemplarFromSegment(demo.segments[0]);
  const e2 = ex.exemplarFromAlternative(demo.alternatives[0]);
  const exLines = ex.exemplarPromptLines([e1, e2], "demo").join("\n");
  t.ok(exLines.includes("문체·구체성·깊이만 참고") && exLines.includes("예시 1 (구간 피드백)") && exLines.includes("예시 2 (대체 발문)"), "exemplar block with style-only instruction");
  t.ok(ex.exemplarPromptLines([], "demo").length === 0 && ex.exemplarSchema.safeParse(e1).success && ex.exemplarSchema.safeParse(e2).success, "empty → no block; exemplars validate");

  t.step("10. 설정 합치기 (요청 사항·모범 예시, 항목마다 최근 것)");
  const ss = await importApp("src/lib/settingsSync.ts");
  const mkSettings = (reqText, reqAt, exAt) =>
    ss.parseSettings({
      requests: { demo: { text: reqText, updatedAt: reqAt }, interview: { text: "", updatedAt: null } },
      exemplars: { demo: { items: [e1], on: true, updatedAt: exAt }, interview: { items: [{ bad: 1 }], on: false, updatedAt: null } },
    });
  const localS = mkSettings("학교 요청", "2026-11-20T00:00:00.000Z", "2026-11-25T00:00:00.000Z");
  const homeS = mkSettings("집 요청", "2026-11-22T00:00:00.000Z", "2026-11-21T00:00:00.000Z");
  const { merged: ms, localChanged } = ss.mergeSettings(localS, homeS);
  t.ok(ms.requests.demo.text === "집 요청" && ms.exemplars.demo.updatedAt === "2026-11-25T00:00:00.000Z" && localChanged, "newer request from home, newer exemplars kept locally");
  t.ok(homeS.exemplars.interview.items.length === 0 && homeS.exemplars.interview.on === false, "invalid exemplar dropped on parse");
  t.ok(!ss.mergeSettings(localS, localS).localChanged && ss.settingsSignature(localS) !== ss.settingsSignature(homeS), "same → no change; signature differs by times");

  t.step("11. 실전 모드: 즉답형 나누기 · 읽을 글 · 한국어 음성 고르기");
  const examLib = await importApp("src/lib/exam.ts");
  const sp = examLib.splitInstant("[구상형 1] 협력 방안?\n[즉답형 1] 학부모가 불참하겠다고 합니다.\n[즉답형 2] 어떻게 하겠습니까?");
  t.ok(sp.prepared === "[구상형 1] 협력 방안?" && sp.instant.startsWith("[즉답형 1]"), "split at the first 즉답형 line");
  t.ok(examLib.speechText(sp.instant) === "학부모가 불참하겠다고 합니다. 어떻게 하겠습니까?", `labels stripped for reading: ${examLib.speechText(sp.instant)}`);
  const vs = [
    { name: "en", lang: "en-US", localService: true },
    { name: "online-ko", lang: "ko-KR", localService: false },
    { name: "Heami", lang: "ko_KR", localService: true },
  ];
  t.ok(examLib.pickKoreanVoice(vs).name === "Heami" && examLib.pickKoreanVoice(vs.slice(0, 2)).name === "online-ko" && examLib.pickKoreanVoice(vs.slice(0, 1)) === null, "prefers a local Korean voice, falls back to online, null if none");
  t.step("12. 말하기: 학생 반응을 받는 감탄사는 군말로 세지 않음");
  const { findSpeechHabits } = await importApp("src/lib/speech.ts");
  const fillers = (txt) => findSpeechHabits(txt).filter((h) => h.kind === "filler").map((h) => h.word);
  t.ok(fillers("아, 얘기는 하고 싶은데 생각할 시간이 필요하구나.").length === 0, "'아, …구나' is a reaction");
  t.ok(fillers("어, 다소리가 거성이한테 도움을 요청했네. 어, 다소리는 어떤 도움을 요청했나요?").join() === "어", "'어, …네' reaction; sentence-start '어,' before a question counts");
  t.ok(fillers("아… 그 부분은 음 잘 모르겠습니다.").join() === "아,음", "'아…' hesitation and '음' still count");
}
