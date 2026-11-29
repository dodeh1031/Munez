import { useSyncExternalStore } from "react";
import type { LastCheck } from "./types";

/** 마지막 연결 점검 결과 — 이 컴퓨터(브라우저)에만 기억 */
const KEY = "imyong-coach:last-check";
const EVENT = "imyong-last-check";

let cachedRaw: string | null = null;
let cachedValue: LastCheck | null = null;

function read(): LastCheck | null {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    raw = null;
  }
  if (raw === cachedRaw) return cachedValue;
  cachedRaw = raw;
  try {
    const v = raw ? (JSON.parse(raw) as LastCheck) : null;
    cachedValue = v && typeof v.at === "string" && typeof v.ok === "boolean" ? v : null;
  } catch {
    cachedValue = null;
  }
  return cachedValue;
}

export function saveLastCheck(value: LastCheck) {
  try {
    localStorage.setItem(KEY, JSON.stringify(value));
  } catch {
    /* 저장 못 해도 점검 결과는 화면에 보임 */
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

export const useLastCheck = () => useSyncExternalStore(subscribe, read, () => null);
