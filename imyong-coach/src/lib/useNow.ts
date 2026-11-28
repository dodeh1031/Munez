import { useSyncExternalStore } from "react";

/**
 * 화면을 연 시각 (ms). 미리 렌더링할 때는 null — 렌더 중에 매번 현재 시각을 읽지 않도록(Cache Components 안전).
 * 한 번 정한 값을 계속 돌려줘 화면이 흔들리지 않습니다.
 */
let opened: number | null = null;
const noopSubscribe = () => () => {};
const getNow = () => (opened ??= Date.now());
export const useNow = () => useSyncExternalStore(noopSubscribe, getNow, () => null);
