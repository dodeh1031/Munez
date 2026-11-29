import type { Metadata } from "next";
import { ExamRunner } from "@/components/exam/ExamRunner";

export const metadata: Metadata = { title: "실전 모드 · 임용 2차 AI 코치" };

export default function ExamPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">실전 모드</h1>
        <p className="mt-2 text-slate-600">
          시험처럼 문제를 받고 구상 시간이 지나면 자동으로 녹화가 시작돼요. 심층면접은 즉답형 문항을 녹화 중에 띄워 줘요.
        </p>
      </div>
      <ExamRunner />
    </div>
  );
}
