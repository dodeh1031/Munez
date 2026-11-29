import { useCallback, useSyncExternalStore } from "react";

/** 이 컴퓨터(브라우저)에 기억하는 켜짐/꺼짐 값 — 접힘 상태 같은 편의 기능용. 저장이 막혀도 화면에서는 동작 */
const EVENT = "imyong-stored-flag";
const memory = new Map<string, boolean>();

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

export function useStoredFlag(key: string, fallback: boolean): [boolean, (value: boolean) => void] {
  const read = () => {
    if (memory.has(key)) return memory.get(key) as boolean;
    try {
      const v = localStorage.getItem(key);
      return v === null ? fallback : v === "1";
    } catch {
      return fallback;
    }
  };
  const value = useSyncExternalStore(subscribe, read, () => fallback);
  const set = useCallback(
    (v: boolean) => {
      memory.set(key, v);
      try {
        localStorage.setItem(key, v ? "1" : "0");
      } catch {
        /* 사생활 보호 모드 등 — 이번 화면에서만 기억 */
      }
      window.dispatchEvent(new Event(EVENT));
    },
    [key],
  );
  return [value, set];
}
