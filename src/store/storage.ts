/**
 * localStorage adapter for zustand/persist.
 * On first run after the upgrade it imports progress from the old site's key,
 * so learners keep their lessons, review words and streak.
 */
import type { PersistStorage, StorageValue } from "zustand/middleware";
import { fromLegacyV1 } from "./migrations";
import { LEGACY_KEY, STORE_VERSION, type PersistedData } from "./types";

const safe = <T>(fn: () => T, fallback: T): T => {
  try {
    return fn();
  } catch {
    return fallback;
  }
};

export const appStorage: PersistStorage<PersistedData> = {
  getItem(name) {
    const raw = safe(() => localStorage.getItem(name), null);
    if (raw) return safe(() => JSON.parse(raw) as StorageValue<PersistedData>, null);
    const legacy = safe(() => localStorage.getItem(LEGACY_KEY), null);
    if (!legacy) return null;
    const code = safe(() => localStorage.getItem(LEGACY_KEY + ".class"), null);
    const data = safe(() => fromLegacyV1(JSON.parse(legacy), code), null);
    return data ? { state: data, version: STORE_VERSION } : null;
  },
  setItem(name, value) {
    safe(() => localStorage.setItem(name, JSON.stringify(value)), undefined);
  },
  removeItem(name) {
    safe(() => localStorage.removeItem(name), undefined);
  },
};
