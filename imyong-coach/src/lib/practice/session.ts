import { preprocessVideo } from "@/lib/ffmpeg/preprocess";
import { practiceWithGemini, uploadToGemini } from "@/lib/gemini/api";
import { useHistoryStore } from "@/lib/history/store";
import { openRecord } from "@/lib/history/viewer";
import { estimateCostUsd } from "@/lib/models";
import type { PracticeAttempt, PracticeMeta, PracticeResult, PracticeTarget } from "@/lib/practice/types";
import { useSessionStore, type PracticeSession } from "@/lib/store";

export { alternativeTarget, criterionLabelOf, segmentTarget } from "@/lib/practice/targets";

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

/** 저장된 기록의 장면을 다시 연습 (기록을 열어 원래 영상·문제를 함께 씀). 화면 이동은 부른 쪽에서 */
export async function startPracticeFromRecord(recordId: string, target: PracticeTarget): Promise<boolean> {
  if (!(await openRecord(recordId))) return false;
  const source = currentPracticeSource();
  if (!source) return false;
  useSessionStore.getState().setPractice({ ...source, target });
  return true;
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
