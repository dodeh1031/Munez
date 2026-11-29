import { create } from "zustand";
import { createTombstoneList } from "@/lib/history/tombstones";
import * as db from "@/lib/problems/db";
import { describeFiles, toFile } from "@/lib/problems/files";
import type { ProblemMergePlan } from "@/lib/problems/merge";
import type { Problem } from "@/lib/problems/types";
import type { EvalMode } from "@/lib/schema/report";
import type { TimeLimits } from "@/lib/timeLimits";

/** 지운 문제 목록 (폴더 동기화 때 다른 컴퓨터에도 전달) */
export const problemTombstones = createTombstoneList("imyong-coach:problems-deleted");

export interface ProblemInput {
  title: string;
  promptText: string;
  timeLimits: TimeLimits | null;
  files: File[];
}

interface ProblemsState {
  problems: Problem[];
  status: "idle" | "loading" | "ready" | "error";
  error: string | null;
  /** 이 컴퓨터에서 보관함을 바꾼 횟수 — 폴더 자동 동기화 신호 */
  localRevision: number;
  load: (force?: boolean) => Promise<void>;
  create: (mode: EvalMode, input: ProblemInput) => Promise<Problem>;
  /** 글·첨부·시간 조건을 지금 입력으로 바꿈 (이름은 그대로) */
  replaceContent: (id: string, input: Omit<ProblemInput, "title">) => Promise<Problem>;
  rename: (id: string, title: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  /** 폴더 동기화 결과 반영 (동기화 신호는 보내지 않음) */
  applyMerge: (plan: Pick<ProblemMergePlan, "add" | "update" | "remove">, files: Map<string, Blob>) => Promise<void>;
  /** 백업 파일에서 불러옴 (다른 컴퓨터에도 전달되도록 동기화 신호를 보냄) */
  importMerge: (plan: Pick<ProblemMergePlan, "add" | "update" | "remove">, files: Map<string, Blob>) => Promise<void>;
  /** 저장해 둔 첨부 파일 다시 만들기 (빠진 파일이 있으면 그 수도 알려 줌) */
  filesOf: (problem: Problem) => Promise<{ files: File[]; missing: number }>;
}

let loading: Promise<void> | null = null;
const now = () => new Date().toISOString();

export const useProblemsStore = create<ProblemsState>()((set, get) => {
  async function put(problem: Problem, files?: Map<string, Blob>) {
    await db.applyProblemChanges([problem], [], files);
    set((s) => ({
      problems: [...s.problems.filter((p) => p.id !== problem.id), problem],
      localRevision: s.localRevision + 1,
    }));
    return problem;
  }

  return {
    problems: [],
    status: "idle",
    error: null,
    localRevision: 0,

    load: (force = false) => {
      if (loading) return loading;
      if (!force && get().status === "ready") return Promise.resolve();
      set({ status: "loading", error: null });
      loading = db
        .listProblems()
        .then((problems) => set({ problems, status: "ready" }))
        .catch((err) => set({ status: "error", error: err instanceof Error ? err.message : String(err) }))
        .finally(() => {
          loading = null;
        });
      return loading;
    },

    create: async (mode, input) => {
      const { attachments, blobs } = await describeFiles(input.files);
      const at = now();
      const problem: Problem = {
        id: crypto.randomUUID(),
        version: 1,
        mode,
        title: input.title,
        promptText: input.promptText,
        timeLimits: input.timeLimits,
        attachments,
        createdAt: at,
        updatedAt: at,
      };
      return put(problem, blobs);
    },

    replaceContent: async (id, input) => {
      const cur = get().problems.find((p) => p.id === id);
      if (!cur) throw new Error("보관함에서 문제를 찾지 못했어요. 다른 컴퓨터에서 지웠을 수 있어요.");
      const { attachments, blobs } = await describeFiles(input.files);
      return put({ ...cur, promptText: input.promptText, timeLimits: input.timeLimits, attachments, updatedAt: now() }, blobs);
    },

    rename: async (id, title) => {
      const cur = get().problems.find((p) => p.id === id);
      if (!cur || cur.title === title) return;
      await put({ ...cur, title, updatedAt: now() });
    },

    remove: async (id) => {
      await db.applyProblemChanges([], [id]);
      problemTombstones.add(id);
      set((s) => ({ problems: s.problems.filter((p) => p.id !== id), localRevision: s.localRevision + 1 }));
    },

    applyMerge: async (plan, files) => {
      const changed = [...plan.add, ...plan.update];
      if (!changed.length && !plan.remove.length) return;
      await db.applyProblemChanges(changed, plan.remove, files);
      const drop = new Set([...plan.remove, ...changed.map((p) => p.id)]);
      set((s) => ({ problems: [...s.problems.filter((p) => !drop.has(p.id)), ...changed] }));
    },

    importMerge: async (plan, files) => {
      await get().applyMerge(plan, files);
      set((s) => ({ localRevision: s.localRevision + 1 }));
    },

    filesOf: async (problem) => {
      const blobs = await db.getFiles(problem.attachments.map((a) => a.hash));
      const files = problem.attachments.flatMap((a) => {
        const blob = blobs.get(a.hash);
        return blob ? [toFile(a, blob)] : [];
      });
      return { files, missing: problem.attachments.length - files.length };
    },
  };
});
