/** 화면에서 고른 분석 모델을 이 컴퓨터에 기억 (브라우저 전용) */
const STORAGE_KEY = "imyong-coach:model";

export function loadSavedModel(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveModelChoice(id: string) {
  try {
    window.localStorage.setItem(STORAGE_KEY, id);
  } catch {
    /* 사생활 보호 모드 등 */
  }
}
