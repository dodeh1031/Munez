import { z } from "zod";
import type { ErrorEvent, StatusEvent } from "@/lib/gemini/events";
import { evalModeSchema } from "@/lib/schema/report";

/**
 * 구간 다시 연습: 리포트에서 고른 장면(구간 피드백·대체 발문) 하나만 다시 찍어,
 * 그 장면의 지난 피드백이 고쳐졌는지 짧게 확인합니다. (브라우저·서버 공용 형식)
 */

export const practiceTargetSchema = z.object({
  /** 같은 장면을 묶는 키: "seg:00:40-01:05" / "alt:02:30:…" */
  key: z.string().min(1).max(200),
  kind: z.enum(["segment", "alternative"]),
  label: z.string().max(200),
  /** 원래 영상의 시각 (MM:SS) */
  at: z.string().max(10),
  end: z.string().max(10).optional(),
  stage: z.string().max(80).optional(),
  /** "area.crit" */
  criterion: z.string().max(80).optional(),
  criterionLabel: z.string().max(160).optional(),
  /** 그때 한 말·행동 */
  original: z.string().max(2000),
  /** 지적한 점 */
  feedback: z.string().max(3000),
  /** 개선 방법 */
  suggestion: z.string().max(3000),
  /** 그대로 해 볼 예시·추천 표현 */
  example: z.string().max(3000).optional(),
});
export type PracticeTarget = z.infer<typeof practiceTargetSchema>;

export const practicePayloadSchema = z.object({
  mode: evalModeSchema,
  model: z.string().max(100).nullable().catch(null),
  promptText: z.string().max(20000).catch(""),
  target: practiceTargetSchema,
  file: z.object({ uri: z.string().min(1), mimeType: z.string().min(1) }),
  durationSec: z.number().positive().nullable(),
  customInstructions: z.string().max(1000).optional().catch(""),
});
export type PracticePayload = z.infer<typeof practicePayloadSchema>;

export const PRACTICE_VERDICTS = ["improved", "partly", "not_yet", "unclear"] as const;
export type PracticeVerdict = (typeof PRACTICE_VERDICTS)[number];

/** AI 응답 형식 (속성 순서 = 작성 순서) */
export const practiceResultSchema = z.object({
  transcript: z
    .array(
      z.object({
        at: z.string().describe("이 연습 영상 기준 시각 MM:SS"),
        text: z.string().describe("들리는 그대로 받아 적은 발화"),
      }),
    )
    .describe("이번 연습 영상의 발화 (짧게, 시간순)"),
  verdict: z
    .enum(PRACTICE_VERDICTS)
    .describe("improved=지적한 점이 분명히 고쳐짐, partly=일부 고쳐짐, not_yet=여전히 같은 문제, unclear=영상으로 판단하기 어려움"),
  score: z.number().int().min(1).max(5).nullable().describe("관련 세부 기준의 1~5점 (관련 기준이 없으면 null)"),
  good: z.array(z.string()).describe("이번에 좋아진 점 1~3개 (영상 근거 포함)"),
  remaining: z.array(z.string()).describe("아직 고칠 점 0~3개"),
  nextTry: z.string().describe("다음 시도에서 바로 할 한 가지 (구체적인 행동이나 대사)"),
  summary: z.string().describe("2~3문장: 판정 → 가장 좋아진 점 → 다음에 할 것"),
});
export type PracticeResult = z.infer<typeof practiceResultSchema>;

export interface PracticeMeta {
  model: string;
  mock: boolean;
  elapsedMs: number;
  usage: { prompt: number | null; output: number | null; thoughts: number | null; total: number | null } | null;
}

/** POST /api/gemini/practice 스트리밍 이벤트 */
export type PracticeEvent = StatusEvent | ErrorEvent | { type: "done"; result: PracticeResult; meta: PracticeMeta };

/** 기록에 남기는 연습 1회 (영상은 남기지 않음) */
export const practiceAttemptSchema = z.object({
  id: z.string().min(1),
  targetKey: z.string().min(1).max(200),
  targetLabel: z.string().max(200),
  createdAt: z.string().min(1),
  verdict: z.enum(PRACTICE_VERDICTS),
  score: z.number().int().min(1).max(5).nullable(),
  summary: z.string().max(3000),
  nextTry: z.string().max(2000),
  model: z.string().max(100),
});
export type PracticeAttempt = z.infer<typeof practiceAttemptSchema>;

export const VERDICT_META: Record<PracticeVerdict, { label: string; className: string }> = {
  improved: { label: "개선됨", className: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  partly: { label: "일부 개선", className: "bg-amber-50 text-amber-800 ring-amber-200" },
  not_yet: { label: "아직", className: "bg-rose-50 text-rose-700 ring-rose-200" },
  unclear: { label: "판단 어려움", className: "bg-slate-100 text-slate-600 ring-slate-200" },
};
