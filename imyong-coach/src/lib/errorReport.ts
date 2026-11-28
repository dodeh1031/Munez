import { MODE_META } from "@/lib/constants";
import { formatBytes, formatSeconds } from "@/lib/format";
import type { GeminiErrorCode } from "@/lib/gemini/events";
import { modelLabel } from "@/lib/models";
import { redactSecrets } from "@/lib/redact";
import type { EvalMode } from "@/lib/schema/report";

/**
 * '오류 정보 복사' 내용 만들기.
 * 문제를 알려 줄 때 필요한 상황(단계·오류 종류·원래 문구·모델·영상 크기·실행 환경)만 담고,
 * 문제 텍스트·요청 사항·파일 이름·API 키처럼 개인적인 내용은 넣지 않습니다.
 */

export type ErrorStep = "preprocess" | "upload" | "analyze";

const STEP_LABEL: Record<ErrorStep, string> = {
  preprocess: "영상 압축 (브라우저)",
  upload: "Gemini 업로드",
  analyze: "AI 분석",
};

export interface ErrorInfoInput {
  at: Date;
  code: GeminiErrorCode;
  message: string;
  /** 원래 오류 문구 (서버가 알려 준 HTTP 상태 등) */
  detail?: string | null;
  step: ErrorStep | null;
  progress: number;
  lastStatus: string | null;
  elapsedSec: number | null;
  mode: EvalMode;
  model: string | null;
  video: { durationSec: number | null; size: number; type: string; source: "upload" | "webcam"; width: number; height: number } | null;
  processed: { size: number; originalSize: number; method: "capture" | "transcode"; width: number; height: number; hasAudio: boolean } | null;
  attachments: { images: number; pdfs: number };
  hasTimeLimits: boolean;
  compare: boolean;
  hasRequests: boolean;
}

export interface RunEnvironment {
  runMode: string;
  origin: string;
  browser: string;
  builtAt: string | null;
}

const pad = (n: number) => String(n).padStart(2, "0");
const stamp = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** 브라우저 이름·버전과 운영체제 (사용자 이름 등은 들어 있지 않음) */
export function describeBrowser(ua: string): string {
  const pick = (re: RegExp, name: string) => {
    const m = re.exec(ua);
    return m ? `${name} ${m[1]}` : null;
  };
  const browser =
    pick(/Edg\/(\d+)/, "Edge") ??
    pick(/Whale\/(\d+)/, "Whale") ??
    pick(/Firefox\/(\d+)/, "Firefox") ??
    pick(/Chrome\/(\d+)/, "Chrome") ??
    pick(/Version\/(\d+)[^ ]* .*Safari/, "Safari") ??
    "기타 브라우저";
  const os = /Windows NT 10/.test(ua)
    ? "Windows 10/11"
    : /Windows/.test(ua)
      ? "Windows"
      : /iPhone|iPad/.test(ua)
        ? "iOS"
        : /Mac OS X/.test(ua)
          ? "macOS"
          : /Android/.test(ua)
            ? "Android"
            : /Linux/.test(ua)
              ? "Linux"
              : "기타 운영체제";
  return `${browser} · ${os}`;
}

/** 지금 실행 환경 (브라우저에서만 호출) */
export function currentEnvironment(): RunEnvironment {
  const built = process.env.APP_BUILT_AT;
  return {
    runMode: process.env.NODE_ENV === "production" ? "실사용 모드 (npm start)" : "개발 모드 (npm run dev)",
    origin: typeof window === "undefined" ? "" : window.location.origin,
    browser: typeof navigator === "undefined" ? "" : describeBrowser(navigator.userAgent),
    builtAt: built ? stamp(new Date(built)) : null,
  };
}

/** 원래 문구가 안내 문구에 이미 들어 있으면(예: 요청 거부) HTTP 상태만 남김 */
function dedupeDetail(detail: string, message: string): string {
  const parts = detail.split(" · ");
  const text = parts.at(-1) ?? "";
  if (parts.length > 1 && text.length >= 20 && message.includes(text.slice(0, 80))) {
    return [...parts.slice(0, -1), "(내용은 안내 문구와 같음)"].join(" · ");
  }
  return detail;
}

export function buildErrorInfo(i: ErrorInfoInput, env: RunEnvironment): string {
  const lines: string[] = ["[임용 2차 AI 코치 오류 정보]"];
  const add = (label: string, value: string | null | undefined | false) => {
    if (value) lines.push(`- ${label}: ${value}`);
  };
  add("발생 시각", stamp(i.at));
  add(
    "단계",
    i.step ? `${STEP_LABEL[i.step]} (진행 ${Math.round(Math.max(0, Math.min(1, i.progress)) * 100)}%)` : "시작 전",
  );
  add("마지막 진행 상황", i.lastStatus);
  add("걸린 시간", i.elapsedSec !== null && formatSeconds(i.elapsedSec));
  add("오류 종류", i.code);
  const message = redactSecrets(i.message).replace(/\s+/g, " ").trim();
  add("안내 문구", message);
  add("원래 오류 문구", i.detail && dedupeDetail(redactSecrets(i.detail), message));
  add("평가 모드", MODE_META[i.mode].label);
  add("모델", i.model ? `${modelLabel(i.model)} (${i.model})` : "서버 기본값");
  if (i.video) {
    add(
      "영상",
      [
        i.video.durationSec !== null && formatSeconds(i.video.durationSec),
        formatBytes(i.video.size),
        i.video.type || "형식 모름",
        i.video.width && i.video.height ? `${i.video.width}×${i.video.height}` : null,
        i.video.source === "webcam" ? "웹캠 녹화" : "파일",
      ]
        .filter(Boolean)
        .join(" · "),
    );
  }
  if (i.processed) {
    add(
      "분석용 영상",
      `${formatBytes(i.processed.originalSize)} → ${formatBytes(i.processed.size)} · ${i.processed.width}×${i.processed.height} · ${
        i.processed.method === "capture" ? "빠른 처리" : "호환 모드"
      } · ${i.processed.hasAudio ? "소리 있음" : "소리 없음"}`,
    );
  }
  add(
    "첨부 문제지",
    i.attachments.images + i.attachments.pdfs > 0
      ? [i.attachments.images && `사진 ${i.attachments.images}`, i.attachments.pdfs && `PDF ${i.attachments.pdfs}`].filter(Boolean).join(" · ")
      : "없음",
  );
  add(
    "추가 설정",
    [i.hasTimeLimits && "시간 조건", i.compare && "지난 피드백 비교", i.hasRequests && "AI 요청 사항"].filter(Boolean).join(" · ") ||
      "없음",
  );
  add("실행 방식", env.runMode);
  add("프로그램 준비 시각", env.builtAt);
  add("주소", env.origin);
  add("브라우저", env.browser);
  lines.push("(문제 텍스트·요청 사항 내용·파일 이름·API 키는 넣지 않았어요)");
  return lines.join("\n");
}

/** 클립보드에 복사 (안 되면 선택 영역 복사로 한 번 더 시도) */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
