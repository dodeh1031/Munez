import type { Rubric } from "@/lib/rubrics";
import type { HistoryRecord } from "@/lib/history/types";

/** 세부 기준별 변화표 한 줄 (회차 순서대로) */
export interface CriterionTrendRow {
  areaId: string;
  areaLabel: string;
  criterionId: string;
  label: string;
  /** "area.crit" */
  key: string;
  /** 채점표 순서 (정렬 기준) */
  order: number;
  /** 회차별 점수. 그 기록에 이 기준이 없으면(채점표 개편 전 기록) null */
  values: (number | null)[];
  /** 회차별 AI 근거 (툴팁용) */
  evidence: { text: string; at: string }[];
  latest: number | null;
  /** 직전 점수 (기록이 있는 회차 기준) */
  previous: number | null;
  /** 보이는 회차 중 첫 점수 */
  first: number | null;
  /** 첫 점수 → 최근 점수 */
  change: number | null;
  /** 최근 → 직전 */
  recentChange: number | null;
  /** 기록이 있는 최근 두 회차가 모두 2점 이하 */
  persistentWeak: boolean;
}

export const WEAK_MAX = 2;

/** 기록(회차 순서)들에서 채점표의 세부 기준마다 점수 흐름을 만듭니다. */
export function buildCriterionTrend(rubric: Rubric, records: HistoryRecord[]): CriterionTrendRow[] {
  const rows: CriterionTrendRow[] = [];
  let order = 0;
  for (const area of rubric.areas) {
    for (const crit of area.criteria) {
      const cells = records.map((r) => r.report.scores[area.id]?.[crit.id]);
      const values = cells.map((c) => (typeof c?.score === "number" ? c.score : null));
      const present = values.filter((v): v is number => v !== null);
      const latest = present.at(-1) ?? null;
      const previous = present.length > 1 ? present[present.length - 2] : null;
      const first = present[0] ?? null;
      rows.push({
        areaId: area.id,
        areaLabel: area.label,
        criterionId: crit.id,
        label: crit.label,
        key: `${area.id}.${crit.id}`,
        order: order++,
        values,
        evidence: cells.map((c) => ({ text: c?.evidence ?? "", at: c?.at ?? "" })),
        latest,
        previous,
        first,
        change: present.length > 1 && latest !== null && first !== null ? latest - first : null,
        recentChange: latest !== null && previous !== null ? latest - previous : null,
        persistentWeak: latest !== null && previous !== null && latest <= WEAK_MAX && previous <= WEAK_MAX,
      });
    }
  }
  return rows;
}

export type TrendSort = "rubric" | "weakFirst" | "change";

export function sortTrendRows(rows: CriterionTrendRow[], sort: TrendSort): CriterionTrendRow[] {
  if (sort === "rubric") return rows;
  const copy = [...rows];
  if (sort === "weakFirst") {
    // 최근 점수 낮은 순 → 같으면 최근에 떨어진 것 먼저 → 채점표 순서 (기록 없는 기준은 맨 뒤)
    copy.sort(
      (a, b) =>
        (a.latest ?? 99) - (b.latest ?? 99) || (a.recentChange ?? 0) - (b.recentChange ?? 0) || a.order - b.order,
    );
  } else {
    // 변화가 큰 순(오른 것·내린 것 모두) → 같으면 오른 것 먼저
    copy.sort(
      (a, b) =>
        Math.abs(b.change ?? 0) - Math.abs(a.change ?? 0) || (b.change ?? 0) - (a.change ?? 0) || a.order - b.order,
    );
  }
  return copy;
}

/** 표 위에 보여 줄 요약: 계속 낮은 기준 · 많이 오른 기준 · 최근 떨어진 기준 */
export function trendHighlights(rows: CriterionTrendRow[], max = 3) {
  const weak = rows
    .filter((r) => r.persistentWeak)
    .sort((a, b) => (a.latest ?? 0) + (a.previous ?? 0) - ((b.latest ?? 0) + (b.previous ?? 0)) || a.order - b.order);
  const improved = rows
    .filter((r) => (r.change ?? 0) > 0)
    .sort((a, b) => (b.change ?? 0) - (a.change ?? 0) || a.order - b.order)
    .slice(0, max);
  const dropped = rows
    .filter((r) => (r.recentChange ?? 0) < 0)
    .sort((a, b) => (a.recentChange ?? 0) - (b.recentChange ?? 0) || a.order - b.order)
    .slice(0, max);
  return { weak: weak.slice(0, max + 2), weakTotal: weak.length, improved, dropped };
}
