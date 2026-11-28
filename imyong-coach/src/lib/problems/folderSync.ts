import { mergeTombstones } from "@/lib/history/merge";
import * as db from "@/lib/problems/db";
import { buildProblemsFile, parseProblemsFile, sha256Hex, syncFileName } from "@/lib/problems/files";
import { planProblemMerge, problemSignature, pruneProblemTombstones } from "@/lib/problems/merge";
import { problemTombstones, useProblemsStore } from "@/lib/problems/store";
import type { Problem, ProblemAttachment } from "@/lib/problems/types";

/**
 * 문제 보관함 폴더 동기화 (기록 동기화와 같은 폴더)
 *  - imyong-problems.json : 문제 목록 + 지운 표시
 *  - imyong-problem-files/ : 문제지 파일 (이름 = 내용 해시 + 확장자 → 같은 이름이면 같은 내용이라 덮어쓰지 않음)
 * 드라이브가 아직 문제지 파일을 다 받지 못했으면 그 문제는 이번에 건너뛰고 다음 동기화 때 가져옵니다.
 */
export const PROBLEMS_FILE_NAME = "imyong-problems.json";
export const PROBLEM_FILES_DIR = "imyong-problem-files";

export interface ProblemSyncResult {
  added: number;
  updated: number;
  removed: number;
  /** 문제지 파일이 아직 폴더에 없어 건너뛴 문제 */
  waiting: number;
  wrote: boolean;
}

type Dir = FileSystemDirectoryHandle;
const entriesOf = (dir: Dir) => (dir as unknown as { values(): AsyncIterable<FileSystemHandle> }).values();

async function readIndex(h: Dir, fail: (msg: string) => Error) {
  let text: string;
  try {
    text = await (await (await h.getFileHandle(PROBLEMS_FILE_NAME)).getFile()).text();
  } catch (err) {
    if (err instanceof DOMException && err.name === "NotFoundError") return null;
    throw err;
  }
  try {
    const parsed = parseProblemsFile(text);
    return { ...parsed, signature: problemSignature(parsed.problems, parsed.deleted) };
  } catch {
    throw fail(
      `폴더의 ${PROBLEMS_FILE_NAME} 파일을 읽지 못했어요. 드라이브가 아직 파일을 받는 중일 수 있으니 잠시 후 다시 시도하세요. ` +
        "계속 이러면 그 파일의 이름을 바꾸거나 지운 뒤 다시 동기화하세요 (이 컴퓨터의 보관함은 그대로 있어요).",
    );
  }
}

async function filesDir(h: Dir, create: boolean): Promise<Dir | null> {
  try {
    return await h.getDirectoryHandle(PROBLEM_FILES_DIR, { create });
  } catch (err) {
    if (!create && err instanceof DOMException && (err.name === "NotFoundError" || err.name === "TypeMismatchError")) return null;
    throw err;
  }
}

async function writeFile(dir: Dir, name: string, data: Blob) {
  const writable = await (await dir.getFileHandle(name, { create: true })).createWritable();
  await writable.write(data);
  await writable.close();
}

export async function syncProblemsInFolder(h: Dir, fail: (msg: string) => Error): Promise<ProblemSyncResult> {
  const store = useProblemsStore.getState();
  await store.load();
  if (useProblemsStore.getState().status !== "ready") {
    throw fail("이 컴퓨터의 문제 보관함을 불러오지 못해 동기화를 멈췄어요. 새로고침한 뒤 다시 시도하세요.");
  }

  // ① 폴더 읽기
  const index = await readIndex(h, fail);
  let dir = await filesDir(h, false);
  const inFolder = new Set<string>();
  if (dir) for await (const entry of entriesOf(dir)) if (entry.kind === "file") inFolder.add(entry.name);

  // ② 합치기 — 들어올 문제의 문제지 파일을 먼저 확보 (없거나 덜 받은 파일이면 그 문제는 다음에)
  const tombstones0 = mergeTombstones(problemTombstones.load(), index?.deleted ?? []);
  const plan = planProblemMerge(useProblemsStore.getState().problems, index?.problems ?? [], tombstones0);
  const blobs = new Map<string, Blob>();
  const waiting: Problem[] = [];
  for (const p of [...plan.add, ...plan.update]) {
    const missing = await db.missingFiles(p.attachments.map((a) => a.hash));
    let ok = true;
    for (const hash of missing) {
      const meta = p.attachments.find((a) => a.hash === hash)!;
      const name = syncFileName(meta);
      if (!dir || !inFolder.has(name)) {
        ok = false;
        break;
      }
      const file = await (await dir.getFileHandle(name)).getFile();
      if ((await sha256Hex(file)) !== hash) {
        ok = false;
        break;
      }
      blobs.set(hash, new Blob([file], { type: meta.type || file.type }));
    }
    if (!ok) waiting.push(p);
  }
  const waitingIds = new Set(waiting.map((p) => p.id));
  const add = plan.add.filter((p) => !waitingIds.has(p.id));
  const update = plan.update.filter((p) => !waitingIds.has(p.id));
  await store.applyMerge({ add, update, remove: plan.remove }, blobs);
  const merged = useProblemsStore.getState().problems;
  const tombstones = pruneProblemTombstones(merged, tombstones0);
  problemTombstones.save(tombstones);

  // ③ 이 컴퓨터에만 있는 문제지 파일을 폴더에 쓰기
  const need = new Map<string, ProblemAttachment>();
  for (const a of merged.flatMap((p) => p.attachments)) if (!inFolder.has(syncFileName(a))) need.set(a.hash, a);
  if (need.size) {
    dir ??= await filesDir(h, true);
    const local = await db.getFiles([...need.keys()]);
    for (const a of need.values()) {
      const blob = local.get(a.hash);
      if (blob && dir) await writeFile(dir, syncFileName(a), blob);
    }
  }

  // ④ 문제 목록 쓰기 (바뀌었을 때만). 아직 못 가져온 다른 컴퓨터의 문제는 목록에서 빠지지 않게 그대로 둠
  const toWrite = [...merged.filter((p) => !waitingIds.has(p.id)), ...waiting];
  const empty = toWrite.length === 0 && tombstones.length === 0 && !index;
  const wrote = !empty && problemSignature(toWrite, tombstones) !== index?.signature;
  if (wrote) await writeFile(h, PROBLEMS_FILE_NAME, new Blob([buildProblemsFile(toWrite, tombstones)], { type: "application/json" }));

  return { added: add.length, updated: update.length, removed: plan.remove.length, waiting: waiting.length, wrote };
}
