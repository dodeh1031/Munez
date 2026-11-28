import type { HistoryRecord } from "@/lib/history/types";
import { alternativeTarget, segmentTarget } from "@/lib/practice/targets";
import type { PracticeTarget, PracticeVerdict } from "@/lib/practice/types";
import type { Rubric } from "@/lib/rubrics";
import type { FollowUpItem, SegmentFeedback } from "@/lib/schema/report";

/**
 * 다음 연습 계획 (AI 없이 기록으로 계산)
 *  - 집중할 기준: 최근 기록에서 계속 낮거나, 평균이 낮거나, 장면 피드백에서 자주 지적된 세부 기준 (최대 3개)
 *  - 아직 고쳐지지 않은 지난 피드백: 가장 최근 '지난 피드백 반영 확인'에서 '아직·일부 개선'인 항목
 *  - 다시 연습이 더 필요한 장면: 다시 연습했지만 마지막 판정이 '개선됨'이 아닌 장면
 *  - 이번 주 체크리스트: 위 내용을 다음 연습에서 할 일로
 */

export const PLAN_WINDOW = 5;

export interface PlanScene {
  recordId: string;
  target: PracticeTarget;
}

export interface PlanFocus {
  key: string;
  label: string;
  areaLabel: string;
  /** 최근 기록 순서대로 (그 기록에 없으면 null) */
  scores: (number | null)[];
  latest: number | null;
  average: number | null;
  persistentWeak: boolean;
  /** 최근 기록의 장면 피드백에서 이 기준으로 지적된(보완 필요) 횟수 */
  flagged: number;
  /** 가장 최근에 받은 개선 방법 */
  tip: string | null;
  /** 다시 연습할 장면 (가장 최근 지적 장면) */
  scene: PlanScene | null;
  /** 가장 최근 기록 */
  recordId: string;
}

export interface PlanUnresolved {
  recordId: string;
  createdAt: string;
  items: Pick<FollowUpItem, "id" | "point" | "status" | "source">[];
}

export interface PlanPracticeAgain {
  recordId: string;
  targetKey: string;
  label: string;
  verdict: PracticeVerdict;
  attempts: number;
  scene: PlanScene | null;
}

export interface PracticePlan {
  basis: { count: number; from: string; to: string };
  focus: PlanFocus[];
  unresolved: PlanUnresolved | null;
  practiceAgain: PlanPracticeAgain[];
  week: { analyses: number; practices: number; improved: number };
  checklist: { id: string; text: string }[];
}

const needsWork = (s: SegmentFeedback) => s.sentiment !== "strength";

/** 이번 주 월요일 0시 (로컬 시각) */
export function weekStart(now: number): number {
  const d = new Date(now);
  const day = (d.getDay() + 6) % 7; // 월=0
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - day);
  return d.getTime();
}

/** 체크리스트 저장 키에 쓰는 주 이름 (예: 2026-11-23) */
export function weekKey(now: number): string {
  const d = new Date(weekStart(now));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function findScene(record: HistoryRecord, key: string, rubric: Rubric): PracticeTarget | null {
  if (key.startsWith("seg:")) {
    for (const s of record.report.segments) {
      const t = segmentTarget(s, rubric);
      if (t.key === key) return t;
    }
  } else if (key.startsWith("alt:")) {
    for (const a of record.report.alternatives) {
      const t = alternativeTarget(a, record.mode);
      if (t.key === key) return t;
    }
  }
  return null;
}

const scoreText = (scores: (number | null)[]) => scores.filter((v): v is number => v !== null).join("→");

/** records: 같은 모드의 기록 (오래된 것 → 최근). 기록이 없으면 null */
export function buildPracticePlan(records: HistoryRecord[], rubric: Rubric, now: number, window = PLAN_WINDOW): PracticePlan | null {
  if (records.length === 0) return null;
  const recent = records.slice(-window);
  const latestRecord = recent[recent.length - 1];

  // ① 집중할 기준
  const candidates: (PlanFocus & { priority: number })[] = [];
  for (const area of rubric.areas) {
    for (const crit of area.criteria) {
      const key = `${area.id}.${crit.id}`;
      const scores = recent.map((r) => r.report.scores[area.id]?.[crit.id]?.score ?? null);
      const present = scores.filter((v): v is number => v !== null);
      if (present.length === 0) continue;
      const latest = present[present.length - 1];
      const previous = present.length > 1 ? present[present.length - 2] : null;
      const average = present.reduce((a, b) => a + b, 0) / present.length;
      const persistentWeak = previous !== null && latest <= 2 && previous <= 2;
      let flagged = 0;
      let scene: PlanScene | null = null;
      let tip: string | null = null;
      for (const r of recent) {
        for (const s of r.report.segments) {
          if (s.criterion !== key || !needsWork(s)) continue;
          flagged++;
          scene = { recordId: r.id, target: segmentTarget(s, rubric) };
          tip = s.suggestion;
        }
      }
      // 장면 지적이 없으면 그 기준 점수의 근거라도 (낮을 때만)
      if (!tip && latest <= 3) tip = latestRecord.report.scores[area.id]?.[crit.id]?.evidence ?? null;
      const qualifies = latest <= 3 || average <= 3 || flagged > 0;
      if (!qualifies) continue;
      const drop = previous !== null && latest < previous ? previous - latest : 0;
      const priority = (persistentWeak ? 100 : 0) + (5 - average) * 10 + (5 - latest) * 6 + flagged * 5 + drop * 4;
      candidates.push({
        key,
        label: crit.label,
        areaLabel: area.label,
        scores,
        latest,
        average: Math.round(average * 10) / 10,
        persistentWeak,
        flagged,
        tip,
        scene,
        recordId: latestRecord.id,
        priority,
      });
    }
  }
  const focus = candidates
    .sort((a, b) => b.priority - a.priority)
    .slice(0, 3)
    .map(({ priority: _p, ...rest }) => {
      void _p;
      return rest;
    });

  // ② 아직 고쳐지지 않은 지난 피드백 (가장 최근 비교 결과)
  let unresolved: PlanUnresolved | null = null;
  for (const r of [...recent].reverse()) {
    const fu = r.report.followUp;
    if (!fu) continue;
    const items = fu.items.filter((i) => i.status === "not_yet" || i.status === "partly").slice(0, 4);
    if (items.length) unresolved = { recordId: r.id, createdAt: r.createdAt, items: items.map(({ id, point, status, source }) => ({ id, point, status, source })) };
    break;
  }

  // ③ 다시 연습이 더 필요한 장면 · 이번 주 연습량
  const start = weekStart(now);
  const practiceAgain: PlanPracticeAgain[] = [];
  let practices = 0;
  let improved = 0;
  for (const r of records) {
    const byKey = new Map<string, NonNullable<HistoryRecord["practice"]>>();
    for (const a of r.practice ?? []) {
      if (Date.parse(a.createdAt) >= start) {
        practices++;
        if (a.verdict === "improved") improved++;
      }
      byKey.set(a.targetKey, [...(byKey.get(a.targetKey) ?? []), a]);
    }
    if (!recent.includes(r)) continue;
    for (const [targetKey, list] of byKey) {
      const last = list[list.length - 1];
      if (last.verdict === "improved") continue;
      const target = findScene(r, targetKey, rubric);
      practiceAgain.push({
        recordId: r.id,
        targetKey,
        label: last.targetLabel,
        verdict: last.verdict,
        attempts: list.length,
        scene: target ? { recordId: r.id, target } : null,
      });
    }
  }
  practiceAgain.splice(3);
  const analyses = records.filter((r) => Date.parse(r.createdAt) >= start).length;

  // ④ 체크리스트
  const checklist: { id: string; text: string }[] = [];
  for (const f of focus) {
    checklist.push({
      id: `focus:${f.key}`,
      text: f.scene
        ? `'${f.label}' 장면 다시 연습하기 (최근 ${scoreText(f.scores)}점)`
        : `'${f.label}'을(를) 의식하며 다음 영상 찍기 (최근 ${scoreText(f.scores)}점)`,
    });
  }
  if (unresolved) {
    checklist.push({
      id: `followup:${unresolved.recordId}`,
      text: `같은 문제로 다시 찍어 아직 고쳐지지 않은 지난 피드백 ${unresolved.items.length}개 확인하기`,
    });
  }
  for (const p of practiceAgain.slice(0, 2)) {
    if (focus.some((f) => f.scene?.target.key === p.targetKey)) continue;
    checklist.push({ id: `again:${p.targetKey}`, text: `'${p.label}' 한 번 더 다시 연습하기` });
  }
  if (analyses === 0) checklist.push({ id: "week:analysis", text: "이번 주 첫 분석하기" });

  return {
    basis: { count: recent.length, from: recent[0].createdAt, to: latestRecord.createdAt },
    focus,
    unresolved,
    practiceAgain,
    week: { analyses, practices, improved },
    checklist: checklist.slice(0, 6),
  };
}
