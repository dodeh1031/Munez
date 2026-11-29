import { Scale } from "lucide-react";
import type { Rubric } from "@/lib/rubrics";
import type { AnalysisReport } from "@/lib/schema/report";

/** 점수 안정화로 여러 번 채점한 리포트: 평균이라는 안내 + 판단이 크게 갈린 기준 */
export function ConsistencyNote({ report, rubric }: { report: AnalysisReport; rubric: Rubric }) {
  const c = report.consistency;
  if (!c) return null;
  const labelOf = (key: string) => {
    const [a, k] = key.split(".");
    const area = rubric.areas.find((x) => x.id === a);
    const crit = area?.criteria.find((x) => x.id === k);
    return crit ? crit.label : key;
  };
  return (
    <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 px-4 py-3 text-sm">
      <p className="flex items-center gap-1.5 font-medium text-indigo-900">
        <Scale className="size-4 text-indigo-600" aria-hidden />
        점수 안정화: 같은 영상을 {c.runs}번 채점한 평균이에요
        {c.runs < 2 && <span className="font-normal text-amber-700">(한 번은 실패해 1번만 반영)</span>}
      </p>
      {c.spread.length > 0 ? (
        <div className="mt-1.5 text-slate-700">
          <p>
            두 번의 판단이 2점 이상 갈린 기준이 {c.spread.length}개 있어요. AI도 확신하지 못한 부분이니 영상에서 직접 확인해 보세요.
          </p>
          <ul className="mt-1 flex flex-wrap gap-1.5">
            {c.spread.map((s) => (
              <li key={s.key} className="rounded-full bg-white px-2 py-0.5 text-xs ring-1 ring-indigo-200">
                {labelOf(s.key)} <span className="tabular-nums text-slate-500">({s.scores.join("점 · ")}점)</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        c.runs >= 2 && <p className="mt-1 text-slate-600">두 번의 채점이 모든 기준에서 1점 이내로 비슷했어요.</p>
      )}
    </div>
  );
}
