/**
 * The store reads saved data while the app is still starting, before the FSRS scheduler is
 * ready. Converting old-site progress must work then too. (This file deliberately never calls
 * initSrs.) Also: the repository contract every storage backend (local now, a server later) meets.
 */
import { describe, expect, it } from "vitest";
import { fromLegacyV1 } from "./migrations";
import { localRepository, memoryRepository, persistStorage, type KeyValue } from "./repository";
import { defaultData, LEGACY_KEY, STORE_KEY, STORE_VERSION } from "./types";

function kv(init: Record<string, string> = {}): KeyValue & { data: Record<string, string> } {
  const data = { ...init };
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; }, removeItem: (k) => { delete data[k]; } };
}

it("imports old-site progress before the scheduler is initialised", () => {
  const d = fromLegacyV1({ lessons: { "a11-02": { step: 4, done: true, best: 80 } }, srs: { "Hallo!": { box: 2, due: "2026-12-20" }, ja: { box: 0, due: "2026-12-01" } } });
  expect(d.lessons["a11-02"].done).toBe(true);
  expect(d.cards["w:Hallo!"].reps).toBe(2);
  expect(d.cards["w:ja"].reps).toBe(0);
});

describe("local repository", () => {
  it("saves and loads a versioned snapshot", () => {
    const store = kv();
    const repo = localRepository(store);
    const data = defaultData(5);
    repo.save({ version: STORE_VERSION, data });
    expect(JSON.parse(store.data[STORE_KEY])).toEqual({ state: data, version: STORE_VERSION });
    expect(repo.load()).toEqual({ version: STORE_VERSION, data });
    repo.clear();
    expect(repo.load()).toBeNull();
  });
  it("reads the old site's key on first run", () => {
    const repo = localRepository(kv({ [LEGACY_KEY]: JSON.stringify({ lessons: { "a11-00": { done: true } } }) }));
    const loaded = repo.load() as { version: number; data: { lessons: Record<string, { done: boolean }> } };
    expect(loaded.version).toBe(STORE_VERSION);
    expect(loaded.data.lessons["a11-00"].done).toBe(true);
  });
  it("survives broken JSON and blocked storage", () => {
    expect(localRepository(kv({ [STORE_KEY]: "{oops" })).load()).toBeNull();
    const blocked: KeyValue = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); }, removeItem: () => { throw new Error("blocked"); } };
    const repo = localRepository(blocked);
    expect(repo.load()).toBeNull();
    expect(() => repo.save({ version: STORE_VERSION, data: defaultData() })).not.toThrow();
  });
});

describe("persist adapter", () => {
  it("works with a synchronous repository", () => {
    const repo = memoryRepository();
    const storage = persistStorage(() => repo);
    const data = defaultData(1);
    void storage.setItem(STORE_KEY, { state: data, version: STORE_VERSION });
    expect(storage.getItem(STORE_KEY)).toEqual({ state: data, version: STORE_VERSION });
  });
  it("works with an asynchronous repository (an account on a server)", async () => {
    const mem = memoryRepository();
    const remote = { load: async () => mem.load(), save: async (s: Parameters<typeof mem.save>[0]) => mem.save(s), clear: async () => mem.clear() };
    const storage = persistStorage(() => remote);
    const data = defaultData(2);
    await storage.setItem(STORE_KEY, { state: data, version: STORE_VERSION });
    await expect(storage.getItem(STORE_KEY)).resolves.toEqual({ state: data, version: STORE_VERSION });
  });
});
