import { preprocessVideo } from "@/lib/ffmpeg/preprocess";
import { practiceWithGemini, uploadToGemini } from "@/lib/gemini/api";
import { useHistoryStore } from "@/lib/history/store";
import { estimateCostUsd } from "@/lib/models";
import type { PracticeAttempt, PracticeMeta, PracticeResult, PracticeTarget } from "@/lib/practice/types";
import type { Rubric } from "@/lib/rubrics";
import type { Alternative, EvalMode, SegmentFeedback } from "@/lib/schema/report";
import { useSessionStore, type PracticeSession } from "@/lib/store";

/** 리포트의 장면 → 다시 연습할 대상 */

export function criterionLabelOf(rubric: Rubric, ref: string | undefined): string | undefined {
  if (!ref) return undefined;
  const [a, c] = ref.split(".");
  const area = rubric.areas.find((x) => x.id === a);
  const crit = area?.criteria.find((x) => x.id === c);
  return area && crit ? `${area.label} · ${crit.label}` : undefined;
}

export function segmentTarget(seg: SegmentFeedback, rubric: Rubric): PracticeTarget {
  return {
    key: `seg:${seg.start}-${seg.end}`,
    kind: "segment",
    label: seg.title || `구간 ${seg.start}`,
    at: seg.start,
    end: seg.end,
    stage: seg.stage || undefined,
    criterion: seg.criterion || undefined,
    criterionLabel: criterionLabelOf(rubric, seg.criterion),
    original: seg.quote ?? "",
    feedback: [seg.observation, seg.why].filter(Boolean).join(" "),
    suggestion: seg.suggestion,
    example: seg.example || undefined,
  };
}

export function alternativeTarget(alt: Alternative, mode: EvalMode): PracticeTarget {
  const variants = alt.variants?.map((v) => (v.label ? `${v.label}: ${v.text}` : v.text)).join(" / ");
  return {
    key: `alt:${alt.at}:${alt.original.slice(0, 16)}`,
    kind: "alternative",
    label: mode === "demo" ? `대체 발문 ${alt.at}` : `대체 답변 ${alt.at}`,
    at: alt.at,
    stage: alt.context || undefined,
    original: alt.original,
    feedback: alt.problem,
    suggestion: [alt.alternative, alt.ifStuck && `막히면: ${alt.ifStuck}`].filter(Boolean).join(" "),
    example: [alt.alternative, variants].filter(Boolean).join(" / ") || undefined,
  };
}

/** 지금 리포트의 출처 (저장된 기록 보기 또는 방금 한 분석). 샘플 리포트면 null */
export function currentPracticeSource(): Omit<PracticeSession, "target"> | null {
  const s = useSessionStore.getState();
  if (s.viewing) {
    const r = s.viewing.record;
    return { mode: r.mode, recordId: r.id, promptText: r.promptText, videoUrl: s.viewing.originalUrl ?? s.viewing.videoUrl };
  }
  if (!s.report) return null;
  return {
    mode: s.report.mode,
    recordId: s.historySave?.status === "saved" ? s.historySave.id : null,
    promptText: s.analyzedInput?.promptText ?? s.promptText,
    videoUrl: s.video ? (s.video.decodable ? s.video.url : (s.processed?.url ?? null)) : null,
  };
}

/** 연습 기록 남기기 (분석 기록의 '고친 시각'이 바뀌어 다른 컴퓨터에도 전달됨) */
export async function appendAttempt(recordId: string, attempt: PracticeAttempt) {
  const history = useHistoryStore.getState();
  await history.load();
  const record = useHistoryStore.getState().records.find((r) => r.id === recordId);
  if (!record) return false;
  await history.update({ ...record, practice: [...(record.practice ?? []), attempt] });
  return true;
}

export type PracticeStep = "preprocess" | "upload" | "check";

/** 연습 영상 → 압축 → 업로드 → AI 확인 */
export async function runPractice(
  input: {
    clip: File;
    durationSec: number | null;
    decodable: boolean;
    session: PracticeSession;
    model: string | null;
    requests: string;
  },
  opts: { signal: AbortSignal; onStep: (step: PracticeStep, progress: number, detail: string) => void },
): Promise<{ result: PracticeResult; meta: PracticeMeta; costUsd: number | null }> {
  const processed = await preprocessVideo(
    { file: input.clip, durationSec: input.durationSec, decodable: input.decodable },
    { signal: opts.signal, onProgress: (p, detail) => opts.onStep("preprocess", p, detail) },
  );
  if (opts.signal.aborted) throw new DOMException("취소됨", "AbortError");
  opts.onStep("upload", 0.05, "Gemini로 업로드하는 중");
  const uploaded = await uploadToGemini(processed.file, {
    signal: opts.signal,
    onStatus: (message, progress) => opts.onStep("upload", progress ?? 0.5, message),
  });
  opts.onStep("check", 0.2, "AI가 연습 영상을 보는 중…");
  const { result, meta } = await practiceWithGemini(
    {
      mode: input.session.mode,
      model: input.model,
      promptText: input.session.promptText,
      target: input.session.target,
      file: { uri: uploaded.uri, mimeType: uploaded.mimeType },
      durationSec: input.durationSec ?? processed.durationSec,
      customInstructions: input.requests,
    },
    { signal: opts.signal, onStatus: (message) => opts.onStep("check", 0.5, message) },
  );
  return { result, meta, costUsd: meta.mock ? null : estimateCostUsd(meta.model, meta.usage) };
}
