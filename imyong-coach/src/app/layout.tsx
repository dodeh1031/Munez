import type { Metadata } from "next";
import { AppHeader } from "@/components/layout/AppHeader";
import { RecoveryWatcher } from "@/components/layout/RecoveryWatcher";
import { UnloadGuard } from "@/components/layout/UnloadGuard";
import { UpdateNotice } from "@/components/layout/UpdateNotice";
// Pretendard 글꼴을 프로그램 안에 포함 (인터넷 없이 동작, 화면에 나온 글자 조각만 불러옴 · SIL OFL 1.1)
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "임용 2차 AI 코치",
  description: "심층면접·수업실연 연습 영상을 AI로 분석하고 피드백을 받는 로컬 웹 도구",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <AppHeader />
        <UpdateNotice />
        <UnloadGuard />
        <RecoveryWatcher />
        <main className="flex-1">{children}</main>
      </body>
    </html>
  );
}
