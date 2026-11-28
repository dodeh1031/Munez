import { mergeTombstones } from "@/lib/history/merge";
import type { Tombstone } from "@/lib/history/types";
import type { Problem } from "@/lib/problems/types";

/** 문제 보관함 합치기 (학교·집 컴퓨터) — 분석 기록과 같은 규칙: 더 최근에 고친 쪽이 남고, 지운 표시가 더 최근이면 지움 */

const time = (iso: string | undefined) => {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(t) ? t : 0;
};
export const problemTime = (p: Problem) => Math.max(time(p.createdAt), time(p.updatedAt));

export interface ProblemMergePlan {
  add: Problem[];
  update: Problem[];
  remove: string[];
  unchanged: number;
}

export function planProblemMerge(local: Problem[], incoming: Problem[], tombstones: Tombstone[] = []): ProblemMergePlan {
  const deletedAt = new Map(mergeTombstones(tombstones).map((t) => [t.id, time(t.deletedAt)]));
  const localById = new Map(local.map((p) => [p.id, p]));
  const incomingById = new Map<string, Problem>();
  for (const p of incoming) {
    const cur = incomingById.get(p.id);
    if (!cur || problemTime(p) > problemTime(cur)) incomingById.set(p.id, p);
  }
  const plan: ProblemMergePlan = { add: [], update: [], remove: [], unchanged: 0 };
  for (const id of new Set([...localById.keys(), ...incomingById.keys()])) {
    const cur = localById.get(id);
    const inc = incomingById.get(id);
    const incIsNewer = Boolean(inc && (!cur || problemTime(inc) > problemTime(cur)));
    const best = incIsNewer ? inc! : cur!;
    const removedAt = deletedAt.get(id);
    if (removedAt !== undefined && removedAt >= problemTime(best)) {
      if (cur) plan.remove.push(id);
      continue;
    }
    if (!inc) continue;
    if (!cur) plan.add.push(inc);
    else if (incIsNewer) plan.update.push(inc);
    else plan.unchanged++;
  }
  return plan;
}

/** 지운 뒤에 다시 고친(살아난) 문제의 삭제 표시는 지움 */
export function pruneProblemTombstones(problems: Problem[], tombstones: Tombstone[]): Tombstone[] {
  const alive = new Map(problems.map((p) => [p.id, problemTime(p)]));
  return mergeTombstones(tombstones).filter((t) => !(alive.has(t.id) && alive.get(t.id)! > time(t.deletedAt)));
}

/** 폴더의 문제 파일 내용이 바뀌었는지 판단하는 요약 */
export function problemSignature(problems: Problem[], tombstones: Tombstone[]): string {
  const ps = problems.map((p) => `${p.id}@${problemTime(p)}`).sort();
  const ds = mergeTombstones(tombstones).map((t) => `${t.id}@${time(t.deletedAt)}`);
  return JSON.stringify([ps, ds]);
}
