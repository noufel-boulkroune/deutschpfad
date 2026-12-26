/**
 * The learner's own pronunciation recordings (U4.1 loop → U4.3 "send to my teacher"), kept in
 * IndexedDB on THIS device only: never uploaded, never exported. Only the last MAX_RECORDINGS stay.
 */
const DB = "deutschpfad-recordings";
const STORE = "recordings";
export const MAX_RECORDINGS = 30;

export interface SavedRecording { id: string; text: string; at: number; blob: Blob; score?: number; passed?: boolean }

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") { reject(new Error("no IndexedDB")); return; }
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IndexedDB failed"));
  });
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then((db) => new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => { db.close(); resolve(req.result); };
    tx.onerror = tx.onabort = () => { db.close(); reject(tx.error ?? new Error("IndexedDB failed")); };
  }));
}

/** All recordings, newest first. */
export const listRecordings = () => run<SavedRecording[]>("readonly", (s) => s.getAll() as IDBRequest<SavedRecording[]>).then((all) => all.sort((a, b) => b.at - a.at)).catch(() => [] as SavedRecording[]);

export async function saveRecording(r: Omit<SavedRecording, "id">): Promise<void> {
  try {
    await run("readwrite", (s) => s.put({ ...r, id: `${r.at}-${Math.random().toString(36).slice(2, 8)}` }));
    const all = await listRecordings();
    for (const old of all.slice(MAX_RECORDINGS)) await run("readwrite", (s) => s.delete(old.id));
  } catch { /* no IndexedDB (private mode): recordings simply aren't kept */ }
}
export const deleteRecording = (id: string) => run("readwrite", (s) => s.delete(id)).then(() => undefined).catch(() => undefined);
