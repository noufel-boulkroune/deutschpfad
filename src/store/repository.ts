/**
 * The ONE storage interface for learning progress. Everything the store saves goes through a
 * ProgressRepository: today the local one (this browser's localStorage), later an account on a
 * server (see docs/backend-plan.md) — the store and the screens don't change.
 *
 * A repository may be synchronous (local) or asynchronous (a server): load/save can return a
 * Promise. Snapshots are versioned; `migrate` turns any older version into the current one.
 */
import type { PersistStorage, StorageValue } from "zustand/middleware";
import { fromLegacyV1 } from "./migrations";
import { LEGACY_KEY, STORE_KEY, STORE_VERSION, type PersistedData } from "./types";

export interface Snapshot {
  version: number;
  data: PersistedData;
}

type MaybePromise<T> = T | Promise<T>;

export interface ProgressRepository {
  /** Saved progress (any version), or null for a new learner. */
  load(): MaybePromise<{ version: number; data: unknown } | null>;
  /** Save the whole current snapshot. Called after every change (debounce in remote repositories). */
  save(snapshot: Snapshot): MaybePromise<void>;
  /** Forget everything stored here. */
  clear(): MaybePromise<void>;
}

/** Key-value storage (localStorage, sessionStorage, or an in-memory stand-in for tests). */
export type KeyValue = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const safe = <T>(fn: () => T, fallback: T): T => {
  try {
    return fn();
  } catch {
    return fallback;
  }
};

/**
 * This browser's localStorage. On first run after the 2026 upgrade it imports progress from the
 * old site's key, so learners keep their lessons and review words.
 */
export function localRepository(kv: KeyValue | null = typeof localStorage === "undefined" ? null : localStorage, key = STORE_KEY): ProgressRepository {
  return {
    load() {
      if (!kv) return null;
      const raw = safe(() => kv.getItem(key), null);
      if (raw) {
        const v = safe(() => JSON.parse(raw) as StorageValue<unknown>, null);
        return v && typeof v === "object" ? { version: typeof v.version === "number" ? v.version : 0, data: v.state } : null;
      }
      const legacy = safe(() => kv.getItem(LEGACY_KEY), null);
      if (!legacy) return null;
      const code = safe(() => kv.getItem(LEGACY_KEY + ".class"), null);
      const data = safe(() => fromLegacyV1(JSON.parse(legacy), Date.now(), code), null);
      return data ? { version: STORE_VERSION, data } : null;
    },
    save({ version, data }) {
      if (kv) safe(() => kv.setItem(key, JSON.stringify({ state: data, version })), undefined);
    },
    clear() {
      if (kv) safe(() => kv.removeItem(key), undefined);
    },
  };
}

/** In memory only (tests, or a browser that blocks storage). */
export function memoryRepository(): ProgressRepository & { snapshot: Snapshot | null } {
  const repo = {
    snapshot: null as Snapshot | null,
    load: () => (repo.snapshot ? { version: repo.snapshot.version, data: JSON.parse(JSON.stringify(repo.snapshot.data)) } : null),
    save: (s: Snapshot) => { repo.snapshot = JSON.parse(JSON.stringify(s)); },
    clear: () => { repo.snapshot = null; },
  };
  return repo;
}

/** Adapter for zustand/persist: the store only ever talks to a ProgressRepository. */
export function persistStorage(repo: () => ProgressRepository): PersistStorage<PersistedData> {
  const toValue = (x: { version: number; data: unknown } | null): StorageValue<PersistedData> | null =>
    x ? { state: x.data as PersistedData, version: x.version } : null;
  return {
    getItem() {
      const loaded = repo().load();
      return loaded instanceof Promise ? loaded.then(toValue) : toValue(loaded);
    },
    setItem(_name, value) {
      return repo().save({ version: value.version ?? STORE_VERSION, data: value.state });
    },
    removeItem() {
      return repo().clear();
    },
  };
}
