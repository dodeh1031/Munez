import type { GeminiErrorCode } from "@/lib/gemini/events";

/**
 * 연결 점검 (POST /api/gemini/check) — 브라우저·서버 공용 타입
 * 몇 초 안에 1원 남짓으로 키·모델·결제 등급·영상 처리를 차례로 확인합니다.
 */
export type CheckStepId = "key" | "model" | "tier" | "video";
/** warn: 쓸 수는 있지만 알아 둘 점 (예: 무료 등급) */
export type CheckStepStatus = "running" | "ok" | "warn" | "fail" | "skip";

export const CHECK_STEPS: { id: CheckStepId; label: string }[] = [
  { id: "key", label: "API 키" },
  { id: "model", label: "모델 사용" },
  { id: "tier", label: "결제 등급" },
  { id: "video", label: "영상 처리" },
];

export type CheckTier = "free" | "paid" | null;

export type CheckEvent =
  | { type: "step"; id: CheckStepId; status: CheckStepStatus; message: string; code?: GeminiErrorCode; detail?: string }
  | {
      type: "done";
      /** 실패한 단계가 없으면 true (warn은 통과) */
      ok: boolean;
      model: string;
      tier: CheckTier;
      mock: boolean;
      elapsedMs: number;
      /** 점검에 든 예상 비용(USD, 유료 등급 가격 기준). 모르면 null */
      costUsd: number | null;
    };

export interface CheckPayload {
  model: string | null;
}

/** 이 컴퓨터에 기억하는 마지막 점검 결과 (화면 안내용) */
export interface LastCheck {
  at: string;
  ok: boolean;
  model: string;
  tier: CheckTier;
  mock: boolean;
}
