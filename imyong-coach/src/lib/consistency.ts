import type { Rubric } from "@/lib/rubrics";
import type { AnalysisReport } from "@/lib/schema/report";

/**
 * 점수 안정화: 같은 영상을 여러 번 채점한 결과를 합칩니다.
 *  - 세부 기준 점수: 평균을 0.5점 단위로 반올림 (각 채점 점수는 runs에 남김)
 *  - 피드백·장면·점검표 등 글은 첫 번째 결과를 그대로 씀
 *  - 판단이 2점 이상 갈린 기준은 consistency.spread로 따로 알려 줌 (영상으로 직접 확인해 볼 항목)
 */
export const SPREAD_ALERT = 2;

const toHalf = (v: number) => Math.round(v * 2) / 2;

export function mergeRuns(reports: AnalysisReport[], rubric: Rubric): AnalysisReport {
  if (reports.length === 0) throw new Error("합칠 채점 결과가 없습니다.");
  const base = structuredClone(reports[0]);
  if (reports.length === 1) return base;
  const spread: { key: string; scores: number[] }[] = [];
  for (const area of rubric.areas) {
    for (const crit of area.criteria) {
      const cell = base.scores[area.id]?.[crit.id];
      if (!cell) continue;
      const values = reports.map((r) => r.scores[area.id]?.[crit.id]?.score).filter((v): v is number => typeof v === "number");
      if (values.length < 2) continue;
      const mean = values.reduce((a, b) => a + b, 0) / values.length;
      base.scores[area.id][crit.id] = { ...cell, score: Math.min(5, Math.max(1, toHalf(mean))), runs: values };
      if (Math.max(...values) - Math.min(...values) >= SPREAD_ALERT) spread.push({ key: `${area.id}.${crit.id}`, scores: values });
    }
  }
  base.consistency = { runs: reports.length, spread };
  return base;
}
