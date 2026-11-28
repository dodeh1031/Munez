import type { Problem } from "@/lib/problems/types";

/**
 * 문제 보관함 저장소 (IndexedDB, 브라우저 전용)
 *  - problems: 문제 글·시간 조건·첨부 목록
 *  - files   : 첨부 파일 내용 (내용 해시 → Blob). 같은 파일은 한 번만 저장
 * 분석 기록 DB와 따로 두어 기록 DB 버전을 올리지 않아도 되게 했습니다.
 */
const DB_NAME = "imyong-coach-problems";
const PROBLEMS = "problems";
const FILES = "files";

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === "undefined") {
        reject(new Error("이 브라우저에서는 문제 보관함(IndexedDB)을 사용할 수 없습니다."));
        return;
      }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(PROBLEMS)) db.createObjectStore(PROBLEMS, { keyPath: "id" });
        if (!db.objectStoreNames.contains(FILES)) db.createObjectStore(FILES);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error("문제 보관함을 열지 못했습니다."));
      req.onblocked = () => reject(new Error("다른 탭이 문제 보관함을 사용 중입니다. 다른 탭을 닫고 새로고침하세요."));
    });
    dbPromise.catch(() => {
      dbPromise = null;
    });
  }
  return dbPromise;
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error("저장이 취소되었습니다 (저장 공간 부족일 수 있음)."));
  });
}

export async function listProblems(): Promise<Problem[]> {
  const db = await openDb();
  return (await request(db.transaction(PROBLEMS, "readonly").objectStore(PROBLEMS).getAll())) as Problem[];
}

/** 문제 저장·삭제를 한 번에 (첨부 내용도 함께). 남은 문제가 쓰지 않는 첨부는 정리 */
export async function applyProblemChanges(put: Problem[], remove: string[], files: Map<string, Blob> = new Map()): Promise<void> {
  const db = await openDb();
  const tx = db.transaction([PROBLEMS, FILES], "readwrite");
  const problems = tx.objectStore(PROBLEMS);
  const fileStore = tx.objectStore(FILES);
  for (const [hash, blob] of files) fileStore.put(blob, hash);
  for (const p of put) problems.put(p);
  for (const id of remove) problems.delete(id);
  if (remove.length || put.length) {
    // 쓰는 첨부 목록을 다시 모아 안 쓰는 파일 지우기
    const all = (await request(problems.getAll())) as Problem[];
    const used = new Set(all.flatMap((p) => p.attachments.map((a) => a.hash)));
    const keys = (await request(fileStore.getAllKeys())) as string[];
    for (const key of keys) if (!used.has(key)) fileStore.delete(key);
  }
  await done(tx);
}

/** 첨부 내용 읽기 (없는 것은 빠짐) */
export async function getFiles(hashes: string[]): Promise<Map<string, Blob>> {
  const db = await openDb();
  const store = db.transaction(FILES, "readonly").objectStore(FILES);
  const out = new Map<string, Blob>();
  for (const hash of new Set(hashes)) {
    const blob = (await request(store.get(hash))) as Blob | undefined;
    if (blob) out.set(hash, blob);
  }
  return out;
}

/** 이 브라우저에 없는 첨부 */
export async function missingFiles(hashes: string[]): Promise<string[]> {
  const db = await openDb();
  const store = db.transaction(FILES, "readonly").objectStore(FILES);
  const missing: string[] = [];
  for (const hash of new Set(hashes)) if ((await request(store.count(hash))) === 0) missing.push(hash);
  return missing;
}
