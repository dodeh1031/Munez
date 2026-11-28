import type { AnalysisMeta, GeminiErrorCode } from "@/lib/gemini/events";
import type { AnalysisReport, EvalMode } from "@/lib/schema/report";
import type { TimeLimits } from "@/lib/timeLimits";

/**
 * 진행 중인 분석 표시 (이 브라우저의 localStorage)
 * AI 분석 단계에 들어가면 작업 번호와 기록에 남길 정보를 적어 두고, 끝나면 지웁니다.
 * 창이 닫혀 표시가 남아 있으면 다음에 앱을 열 때 서버에 결과를 물어 기록에 저장합니다(RecoveryWatcher).
 * 다른 탭이 아직 그 분석을 진행 중인지는 heartbeat(몇 초마다 갱신)로 구분합니다.
 */
const KEY = "imyong-coach:pending-analysis";
export const HEARTBEAT_MS = 4000;
/** 이보다 오래 갱신이 없으면 그 창은 닫힌 것으로 봄 */
export const STALE_MS = 15000;

export interface PendingAnalysis {
  jobId: string;
  startedAt: string;
  heartbeat: number;
  /** 기록에 남길 정보 (분석을 시작할 때의 입력) */
  record: {
    mode: EvalMode;
    title: string;
    promptText: string;
    durationSec: number | null;
    timeLimits: TimeLimits;
    customInstructions?: string;
    problemId?: string;
  };
}

export function loadPending(): PendingAnalysis | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return raw && typeof raw.jobId === "string" && raw.record ? (raw as PendingAnalysis) : null;
  } catch {
    return null;
  }
}

export function savePending(p: PendingAnalysis) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* 저장 불가(사생활 보호 모드 등) — 복구만 안 될 뿐 */
  }
}

export function clearPending(jobId?: string) {
  try {
    if (!jobId || loadPending()?.jobId === jobId) localStorage.removeItem(KEY);
  } catch {
    /* 무시 */
  }
}

export function touchPending(jobId: string) {
  const p = loadPending();
  if (p?.jobId === jobId) savePending({ ...p, heartbeat: Date.now() });
}

/** 서버의 작업 상태 */
export type JobResponse =
  | { id: string; status: "running" | "cancelled" | "missing" }
  | { id: string; status: "done"; result: { report: AnalysisReport; meta: AnalysisMeta } }
  | { id: string; status: "error"; error: { code: GeminiErrorCode; message: string } };

export async function fetchJob(id: string): Promise<JobResponse> {
  const res = await fetch(`/api/gemini/job?id=${encodeURIComponent(id)}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`작업 상태를 확인하지 못했습니다 (HTTP ${res.status}).`);
  return (await res.json()) as JobResponse;
}

export function jobAction(id: string, action: "cancel" | "forget"): Promise<void> {
  return fetch("/api/gemini/job", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, action }),
    keepalive: true,
  }).then(
    () => undefined,
    () => undefined,
  );
}
