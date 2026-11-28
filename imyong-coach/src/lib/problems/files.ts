import { attachmentKind } from "@/lib/attachments";
import { MODE_META } from "@/lib/constants";
import type { Tombstone } from "@/lib/history/types";
import { tombstoneSchema } from "@/lib/history/types";
import type { EvalMode } from "@/lib/schema/report";
import { EMPTY_TIME_LIMITS, limitsForMode, sameLimits, type TimeLimits } from "@/lib/timeLimits";
import {
  PROBLEM_TITLE_MAX,
  PROBLEMS_FILE_APP,
  problemSchema,
  problemsFileSchema,
  type Problem,
  type ProblemAttachment,
} from "@/lib/problems/types";

/** 파일 내용의 SHA-256 (16진수) */
export async function sha256Hex(blob: Blob): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** 첨부 파일 → 저장할 목록 정보 + 내용 */
export async function describeFiles(files: File[]): Promise<{ attachments: ProblemAttachment[]; blobs: Map<string, Blob> }> {
  const attachments: ProblemAttachment[] = [];
  const blobs = new Map<string, Blob>();
  for (const file of files) {
    const hash = await sha256Hex(file);
    attachments.push({ hash, name: file.name, type: file.type, size: file.size, kind: attachmentKind(file) ?? "image" });
    blobs.set(hash, file);
  }
  return { attachments, blobs };
}

/** 저장해 둔 내용으로 첨부 파일 다시 만들기 */
export function toFile(meta: ProblemAttachment, blob: Blob): File {
  return new File([blob], meta.name, { type: meta.type || blob.type });
}

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/heic": "heic",
  "image/heif": "heif",
  "application/pdf": "pdf",
};

/** 동기화 폴더에 둘 첨부 파일 이름 (내용 해시 + 확장자 → 같은 이름이면 같은 내용) */
export const syncFileName = (a: ProblemAttachment) => `${a.hash}.${EXT[a.type] ?? a.name.split(".").pop()?.toLowerCase() ?? "bin"}`;

/** 문제 이름 기본값: 첫 줄 → 첫 첨부 이름 → '수업실연 문제' */
export function defaultProblemTitle(promptText: string, files: { name: string }[], mode: EvalMode): string {
  const firstLine = promptText
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .find(Boolean);
  const base = firstLine ?? files[0]?.name.replace(/\.[^.]+$/, "") ?? `${MODE_META[mode].label} 문제`;
  return base.length > 40 ? `${base.slice(0, 40)}…` : base;
}

export const cleanTitle = (title: string, fallback: string) => title.replace(/\s+/g, " ").trim().slice(0, PROBLEM_TITLE_MAX) || fallback;

/** 지금 입력이 보관함 문제와 다른지 (글·첨부·시간 조건) */
export function differsFromProblem(
  problem: Problem,
  input: { promptText: string; files: { name: string; size: number; type: string }[]; timeLimits: TimeLimits },
): boolean {
  if (input.promptText.trim() !== problem.promptText.trim()) return true;
  const a = input.files.map((f) => `${f.name}|${f.size}|${f.type}`).join("\n");
  const b = problem.attachments.map((f) => `${f.name}|${f.size}|${f.type}`).join("\n");
  if (a !== b) return true;
  return !sameLimits(limitsForMode(input.timeLimits, problem.mode), problem.timeLimits ?? limitsForMode(EMPTY_TIME_LIMITS, problem.mode));
}

/** 동기화 폴더의 문제 목록 파일 */
export function buildProblemsFile(problems: Problem[], deleted: Tombstone[]): string {
  return JSON.stringify(
    { app: PROBLEMS_FILE_APP, kind: "problems", version: 1, exportedAt: new Date().toISOString(), problems, deleted },
    null,
    2,
  );
}

export function parseProblemsFile(text: string): { problems: Problem[]; deleted: Tombstone[] } {
  const file = problemsFileSchema.parse(JSON.parse(text));
  const problems = file.problems.flatMap((p) => {
    const parsed = problemSchema.safeParse(p);
    return parsed.success ? [parsed.data as Problem] : [];
  });
  const deleted = (file.deleted ?? []).flatMap((t) => {
    const parsed = tombstoneSchema.safeParse(t);
    return parsed.success ? [parsed.data] : [];
  });
  return { problems, deleted };
}
