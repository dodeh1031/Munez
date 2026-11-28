import { mergeTombstones } from "@/lib/history/merge";
import { tombstoneSchema, type Tombstone } from "@/lib/history/types";

/**
 * 지운 항목 목록 (이 브라우저의 localStorage)
 * 폴더 동기화 때 다른 컴퓨터에 남아 있는 같은 항목을 지우고, 지운 항목이 되살아나지 않게 합니다.
 * 분석 기록과 문제 보관함이 각자 목록을 씁니다.
 */
export function createTombstoneList(key: string) {
  function load(): Tombstone[] {
    try {
      const raw = JSON.parse(localStorage.getItem(key) ?? "[]");
      if (!Array.isArray(raw)) return [];
      return raw.flatMap((t) => {
        const parsed = tombstoneSchema.safeParse(t);
        return parsed.success ? [parsed.data] : [];
      });
    } catch {
      return [];
    }
  }
  function save(list: Tombstone[]) {
    try {
      localStorage.setItem(key, JSON.stringify(mergeTombstones(list)));
    } catch {
      /* 저장 불가(사생활 보호 모드 등) — 동기화 때 삭제가 전달되지 않을 뿐 */
    }
  }
  return {
    load,
    save,
    add(id: string) {
      save([...load(), { id, deletedAt: new Date().toISOString() }]);
    },
    forget(ids: string[]) {
      if (ids.length === 0) return;
      const drop = new Set(ids);
      save(load().filter((t) => !drop.has(t.id)));
    },
  };
}

const historyTombstones = createTombstoneList("imyong-coach:deleted");

export const loadTombstones = historyTombstones.load;
export const saveTombstones = historyTombstones.save;
export const addTombstone = historyTombstones.add;
export const forgetTombstones = historyTombstones.forget;
