/**
 * 문제지 첨부 (사진·캡처·PDF 여러 개)
 *  - 브라우저: 큰 사진은 글자가 읽히는 선(긴 변 2400px, JPEG 88%)으로 줄여서 보냄 → 여러 장을 올려도 요청 용량을 넘지 않음
 *  - 서버: 같은 제한값으로 다시 검사한 뒤 Gemini에 그대로(inline) 전달
 * 이 모듈은 서버에서도 상수만 가져다 쓰므로, DOM은 함수 안에서만 사용합니다.
 */

export const MAX_ATTACHMENTS = 6;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_PDF_BYTES = 15 * 1024 * 1024;
/** Gemini 요청 한 번에 직접 담을 수 있는 크기(약 20MB)보다 조금 작게 */
export const MAX_ATTACHMENT_TOTAL = 18 * 1024 * 1024;

export type AttachmentKind = "image" | "pdf";

export function attachmentKind(file: { type: string; name: string }): AttachmentKind | null {
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) return "pdf";
  if (file.type.startsWith("image/") || /\.(heic|heif|png|jpe?g|webp)$/i.test(file.name)) return "image";
  return null;
}

/** 서버에 보낼 MIME 타입 (브라우저가 비워 보낸 경우 확장자로 추정) */
export function attachmentMime(file: { type: string; name: string }): string {
  if (file.type) return file.type;
  if (/\.pdf$/i.test(file.name)) return "application/pdf";
  if (/\.png$/i.test(file.name)) return "image/png";
  if (/\.webp$/i.test(file.name)) return "image/webp";
  if (/\.(heic)$/i.test(file.name)) return "image/heic";
  if (/\.(heif)$/i.test(file.name)) return "image/heif";
  return "image/jpeg";
}

const RESIZE_LONG_SIDE = 2400;
const RESIZE_ABOVE_BYTES = 1.5 * 1024 * 1024;

/**
 * 큰 사진을 줄이기 (브라우저 전용). 작은 사진·PDF·브라우저가 못 여는 형식(HEIC 등)은 그대로 돌려줍니다.
 */
export async function prepareAttachment(file: File): Promise<File> {
  if (attachmentKind(file) !== "image" || file.type === "image/gif") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const longSide = Math.max(bitmap.width, bitmap.height);
    if (file.size <= RESIZE_ABOVE_BYTES && longSide <= RESIZE_LONG_SIDE) {
      bitmap.close();
      return file;
    }
    const scale = Math.min(1, RESIZE_LONG_SIDE / longSide);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.fillStyle = "#fff"; // 투명 배경 PNG도 흰 바탕으로
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
    if (!blob || blob.size >= file.size) return file;
    const base = file.name.replace(/\.[^.]+$/, "") || "문제지";
    return new File([blob], `${base}.jpg`, { type: "image/jpeg", lastModified: file.lastModified });
  } catch {
    return file; // 브라우저가 열 수 없는 형식(예: HEIC)은 원본 그대로 (Gemini는 읽을 수 있음)
  }
}

/** 두 첨부 목록이 같은지 (같은 파일 객체, 같은 순서) */
export function sameFiles(a: readonly File[] | undefined, b: readonly File[] | undefined): boolean {
  if (!a || !b || a.length !== b.length) return false;
  return a.every((f, i) => f === b[i]);
}
