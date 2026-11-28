import { z } from "zod";
import { evalModeSchema, type EvalMode } from "@/lib/schema/report";
import { timeLimitsSchema, type TimeLimits } from "@/lib/timeLimits";

/**
 * 문제 보관함의 문제 1개: 수업 조건·면접 문항 글, 문제지 사진·PDF, 시간 조건.
 * 같은 문제로 다시 연습할 때 불러오고, 분석 기록에 problemId로 연결해 '이 문제 연습 n회'와 지난 피드백 비교에 씁니다.
 * 첨부 파일 내용은 따로(내용 해시 → Blob) 저장해 같은 파일을 여러 번 저장하지 않습니다.
 */
export interface ProblemAttachment {
  /** 파일 내용의 SHA-256 (16진수) — 저장·동기화 파일 이름 */
  hash: string;
  name: string;
  type: string;
  size: number;
  kind: "image" | "pdf";
}

export interface Problem {
  id: string;
  version: 1;
  mode: EvalMode;
  title: string;
  promptText: string;
  /** 이 모드에서 쓰는 시간 조건만 (limitsForMode) */
  timeLimits: TimeLimits | null;
  attachments: ProblemAttachment[];
  createdAt: string;
  /** 마지막으로 고친 시각 — 컴퓨터끼리 합칠 때 더 최근 것을 남기는 기준 */
  updatedAt: string;
}

export const PROBLEM_TITLE_MAX = 60;

export const problemAttachmentSchema = z.object({
  hash: z.string().regex(/^[0-9a-f]{64}$/),
  name: z.string().min(1).max(300),
  type: z.string().max(100),
  size: z.number().int().nonnegative(),
  kind: z.enum(["image", "pdf"]),
});

export const problemSchema = z.object({
  id: z.string().min(1),
  version: z.literal(1).catch(1),
  mode: evalModeSchema,
  title: z.string().min(1).max(PROBLEM_TITLE_MAX),
  promptText: z.string().max(20000).catch(""),
  timeLimits: timeLimitsSchema.nullable().catch(null),
  attachments: z.array(problemAttachmentSchema).max(10),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

export const PROBLEMS_FILE_APP = "imyong-coach";

export const problemsFileSchema = z.object({
  app: z.literal(PROBLEMS_FILE_APP),
  kind: z.literal("problems"),
  version: z.literal(1),
  exportedAt: z.string(),
  problems: z.array(z.unknown()),
  deleted: z.array(z.unknown()).optional(),
});
