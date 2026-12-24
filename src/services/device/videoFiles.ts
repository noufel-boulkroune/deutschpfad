/**
 * Class video FILES the learner picked on this device, kept in IndexedDB (never uploaded,
 * never exported). Keyed by Stunde id.
 */
const DB = "deutschpfad-videos";
const STORE = "files";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") { reject(new Error("no IndexedDB")); return; }
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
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

export async function saveVideoFile(key: string, file: Blob): Promise<void> {
  // Ask the browser to keep it (not evict it under storage pressure). Best effort.
  void navigator.storage?.persist?.().catch(() => false);
  await run("readwrite", (s) => s.put(file, key));
}
export const loadVideoFile = (key: string) => run<Blob | undefined>("readonly", (s) => s.get(key) as IDBRequest<Blob | undefined>);
export const deleteVideoFile = (key: string) => run("readwrite", (s) => s.delete(key)).then(() => undefined);
