/**
 * Turns any saved/exported data (old v1 site, or any older store version)
 * into the current PersistedData shape. Pure and unit tested.
 */
import { stageOf, type WordCard } from "../domain/ladder";
import { fromLegacyBox, type SrsCard } from "../domain/srs";
import { defaultData, STORE_VERSION, type PersistedData } from "./types";

interface LegacyV1 {
  lang?: string;
  rate?: number;
  voice?: string;
  lessons?: Record<string, { step?: number; done?: boolean; best?: number }>;
  srs?: Record<string, { box?: number; due?: string }>;
  streak?: { last?: string; count?: number };
  links?: { title: string; url: string }[];
  welcomed?: boolean;
}

/** Old site (single object in localStorage "deutschpfad.v1"). */
export function fromLegacyV1(old: LegacyV1, classCode: string | null = null, now = Date.now()): PersistedData {
  const d = defaultData();
  d.settings.lang = old.lang === "ar" ? "ar" : "en";
  if (typeof old.rate === "number") d.settings.rate = old.rate;
  if (typeof old.voice === "string") d.settings.voice = old.voice;
  d.settings.welcomed = !!old.welcomed;
  for (const [id, l] of Object.entries(old.lessons ?? {})) {
    d.lessons[id] = { step: l.step ?? 0, done: !!l.done, best: l.best ?? 0 };
  }
  for (const [word, c] of Object.entries(old.srs ?? {})) {
    const card = fromLegacyBox(c.box ?? 0, c.due ?? "", now);
    d.cards["w:" + word] = { ...card, stage: stageOf(card) };
  }
  if (old.streak) d.streak = { last: old.streak.last ?? "", count: old.streak.count ?? 0 };
  d.links = Array.isArray(old.links) ? old.links.filter((l) => l && l.url) : [];
  d.classCode = classCode;
  return d;
}

/**
 * v3 (learning ladder): every card gets a stage. Cards with ≥ 2 successful reviews
 * (estimated as reviews − lapses: there is no grade log) → stage 3, other reviewed cards → 1,
 * never-reviewed cards → 0 (MEET). Due dates are kept. Idempotent.
 */
export function withStages(cards: Record<string, Partial<WordCard> & SrsCard>): Record<string, WordCard> {
  const out: Record<string, WordCard> = {};
  for (const [id, c] of Object.entries(cards ?? {})) out[id] = { ...c, stage: stageOf(c) };
  return out;
}

/** Store versions → current. Add a case for every future version bump. */
export function migrate(persisted: unknown, version: number): PersistedData {
  const base = defaultData();
  const p = (version < 2 ? fromLegacyV1(persisted as LegacyV1) : (persisted ?? {})) as Partial<PersistedData>;
  return {
    ...base,
    ...p,
    settings: { ...base.settings, ...(p.settings ?? {}) },
    cards: withStages((p.cards ?? {}) as Record<string, WordCard>),
  };
}

/** Accept an exported file from any version of the site. */
export function importAny(json: unknown): PersistedData {
  const o = json as { app?: string; version?: number; data?: unknown };
  if (o && o.app === "deutschpfad" && typeof o.version === "number" && o.data && typeof o.data === "object") return migrate(o.data, o.version);
  // old exports were the raw v1 object: it must at least have lessons or review words
  const v1 = json as LegacyV1;
  const isObj = (x: unknown) => !!x && typeof x === "object" && !Array.isArray(x);
  if (isObj(v1) && (isObj(v1.lessons) || isObj(v1.srs))) return fromLegacyV1(v1);
  // Anything else would silently replace all progress with nothing.
  throw new Error("Not a DeutschPfad progress file");
}

export const exportEnvelope = (data: PersistedData) => ({ app: "deutschpfad", version: STORE_VERSION, exportedAt: new Date().toISOString(), data });
