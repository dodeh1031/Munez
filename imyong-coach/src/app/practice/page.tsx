import type { Metadata } from "next";
import { PracticeWorkbench } from "@/components/practice/PracticeWorkbench";

export const metadata: Metadata = { title: "구간 다시 연습 · 임용 2차 AI 코치" };

export default function PracticePage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <PracticeWorkbench />
    </div>
  );
}
