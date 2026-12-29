/**
 * Turns any saved/exported data (old v1 site, or any older store version) into the current
 * PersistedData shape. Pure and unit tested. No progress is ever dropped: lessons, cards (with
 * their due dates), units, mistakes, links and the class code are kept; only streak/XP/goal fields go (v4). v5 adds `skipped` / `skipAsked` on lessons (nothing to convert).
 */
import { stageOf, type WordCard } from "../domain/ladder";
import { fromLegacyBox, type SrsCard } from "../domain/srs";
import { defaultData, defaultSettings, emptyDay, FOUNDATION_LESSON_IDS, newId, STORE_VERSION, type DayLog, type LessonProgress, type Meta, type PersistedData, type Settings } from "./types";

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
export function fromLegacyV1(old: LegacyV1, now = Date.now(), classCode: string | null = null): PersistedData {
  const d = defaultData(now);
  d.settings.lang = old.lang === "ar" ? "ar" : "en";
  if (typeof old.rate === "number") d.settings.rate = old.rate;
  if (typeof old.voice === "string") d.settings.voice = old.voice;
  d.settings.welcomed = !!old.welcomed;
  for (const [id, l] of Object.entries(old.lessons ?? {})) {
    d.lessons[id] = { step: l.step ?? 0, done: !!l.done, best: l.best ?? 0, updatedAt: now };
  }
  for (const [word, c] of Object.entries(old.srs ?? {})) {
    const card = fromLegacyBox(c.box ?? 0, c.due ?? "", now);
    d.cards["w:" + word] = { ...card, stage: stageOf(card), updatedAt: now };
  }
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

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const num = (x: unknown, fallback = 0) => (typeof x === "number" && Number.isFinite(x) ? x : fallback);

/** Settings of any version → current (removed fields are dropped, new ones get defaults). */
function settingsOf(raw: unknown): Settings {
  const s = isObj(raw) ? raw : {};
  const base = defaultSettings();
  return {
    lang: s.lang === "ar" ? "ar" : "en",
    rate: num(s.rate, base.rate),
    voice: typeof s.voice === "string" ? s.voice : base.voice,
    welcomed: typeof s.welcomed === "boolean" ? s.welcomed : base.welcomed,
    sfx: typeof s.sfx === "boolean" ? s.sfx : base.sfx,
    pronScoring: typeof s.pronScoring === "boolean" ? s.pronScoring : null,
    // v4: new words per block. The old "new words per day" doesn't carry over: automatic suggestion.
    newWords: typeof s.newWords === "number" ? s.newWords : null,
    // Phase 3: optional daily goal in minutes. Allow-list: v1–v3 had an XP "dailyGoal" (e.g. 50) that must not become a 50-minute ring.
    ...([5, 10, 15, 20].includes(s.dailyGoal as number) ? { dailyGoal: s.dailyGoal as number } : {}),
    ...(typeof s.updatedAt === "number" ? { updatedAt: s.updatedAt } : {}),
  };
}

/** v1–v3 day logs (xp, reviews, lessons, spoken, newCards, bonusNew) → v4. Old answers weren't split into right/wrong, so they don't feed the accuracy. */
function dayOf(raw: unknown): DayLog {
  const d = isObj(raw) ? raw : {};
  if ("answers" in d) return { ...emptyDay(), blocks: num(d.blocks), answers: num(d.answers), correct: num(d.correct), newCards: num(d.newCards), seconds: num(d.seconds), ...(d.listened ? { listened: num(d.listened) } : {}), ...(d.spoken ? { spoken: num(d.spoken) } : {}), ...(d.learned ? { learned: num(d.learned) } : {}), ...(Array.isArray(d.planDone) ? { planDone: d.planDone.filter((x): x is NonNullable<DayLog["planDone"]>[number] => ["learn", "listen", "speak", "review"].includes(x as string)) } : {}), ...(d.updatedAt ? { updatedAt: num(d.updatedAt) } : {}) };
  return { ...emptyDay(), newCards: num(d.newCards) };
}

function metaOf(raw: unknown, now: number): Meta {
  const m = isObj(raw) ? raw : {};
  const out: Meta = {
    deviceId: typeof m.deviceId === "string" && m.deviceId ? m.deviceId : newId(),
    createdAt: num(m.createdAt, now),
    updatedAt: num(m.updatedAt, now),
  };
  for (const k of ["resetAt", "planClearedAt", "linksAt", "classCodeAt"] as const) if (typeof m[k] === "number") out[k] = m[k] as number;
  if (isObj(m.removedCards)) out.removedCards = Object.fromEntries(Object.entries(m.removedCards).filter(([, v]) => typeof v === "number")) as Record<string, number>;
  return out;
}

/**
 * v6: the Grundlagen unit is new and comes first. Learners who already started (any lesson or card)
 * get it as skipped, so Continue doesn't send them back to the beginning; they can open it any time.
 */
export function withFoundationsSkipped(d: PersistedData, now: number): PersistedData {
  if (!Object.keys(d.lessons).length && !Object.keys(d.cards).length) return d;
  const lessons = { ...d.lessons };
  for (const id of FOUNDATION_LESSON_IDS) if (!lessons[id]) lessons[id] = { step: 0, done: false, best: 0, skipped: now, updatedAt: now };
  return { ...d, lessons };
}

/** Store versions → current. Add a case for every future version bump. */
export function migrate(persisted: unknown, version: number, now = Date.now()): PersistedData {
  const d = migrateData(persisted, version, now);
  return version < 6 ? withFoundationsSkipped(d, now) : d;
}

function migrateData(persisted: unknown, version: number, now: number): PersistedData {
  if (version < 2) return fromLegacyV1((persisted ?? {}) as LegacyV1, now);
  const p = isObj(persisted) ? persisted : {};
  const base = defaultData(now);
  const days: Record<string, DayLog> = {};
  for (const [k, v] of Object.entries(isObj(p.days) ? p.days : {})) days[k] = dayOf(v);
  const lessons: Record<string, LessonProgress> = {};
  for (const [k, v] of Object.entries(isObj(p.lessons) ? p.lessons : {})) {
    const { skipped, skipAsked, ...l } = (isObj(v) ? v : {}) as Partial<LessonProgress>;
    lessons[k] = {
      ...l, step: num(l.step), done: !!l.done, best: num(l.best), updatedAt: num(l.updatedAt, num(l.completedAt, now)),
      // v5: "I already know this". Older data has none; anything that isn't a time is dropped.
      ...(num(skipped) > 0 ? { skipped: num(skipped) } : {}),
      ...(skipAsked === true ? { skipAsked: true } : {}),
    };
  }
  // v2/v3 Stunde progress had "watched" (class videos are device-only now): keep the practice part.
  const units: PersistedData["units"] = {};
  for (const [k, v] of Object.entries(isObj(p.units) ? p.units : {})) {
    const u = isObj(v) ? v : {};
    units[k] = { ...(u.practised ? { practised: num(u.practised) } : {}), ...(u.best != null ? { best: num(u.best) } : {}), ...(u.sessions != null ? { sessions: num(u.sessions) } : {}), ...(u.listened ? { listened: num(u.listened) } : {}), updatedAt: num(u.updatedAt, num(u.practised, now)) };
  }
  return {
    meta: metaOf(p.meta, now),
    settings: settingsOf(p.settings),
    plan: isObj(p.plan) && Array.isArray(p.plan.days) ? (p.plan as unknown as PersistedData["plan"]) : null,
    lessons,
    units,
    packs: isObj(p.packs) ? (p.packs as PersistedData["packs"]) : {},
    cards: withStages((isObj(p.cards) ? p.cards : {}) as Record<string, WordCard>),
    days,
    mistakes: isObj(p.mistakes) ? (p.mistakes as PersistedData["mistakes"]) : base.mistakes,
    // v7: skill log (sounds, grammar points). Older data starts empty.
    skills: Object.fromEntries(Object.entries(isObj(p.skills) ? p.skills : {}).filter(([, v]) => isObj(v)).map(([k, v]) => { const x = v as Record<string, unknown>; return [k, { wrong: num(x.wrong), right: num(x.right), last: num(x.last) }]; })),
    links: Array.isArray(p.links) ? (p.links as PersistedData["links"]).filter((l) => l && typeof l.url === "string") : [],
    classCode: typeof p.classCode === "string" && p.classCode ? p.classCode : null,
  };
}

/** Accept an exported file from any version of the site. */
export function importAny(json: unknown): PersistedData {
  const o = json as { app?: string; version?: number; data?: unknown };
  if (o && o.app === "deutschpfad" && typeof o.version === "number" && o.data && typeof o.data === "object") return migrate(o.data, o.version);
  // old exports were the raw v1 object: it must at least have lessons or review words
  const v1 = json as LegacyV1;
  if (isObj(v1) && (isObj(v1.lessons) || isObj(v1.srs))) return fromLegacyV1(v1);
  // Anything else would silently replace all progress with nothing.
  throw new Error("Not a DeutschPfad progress file");
}

/** The export file: versioned, so any later version (or a server) can read it. */
export const exportEnvelope = (data: PersistedData) => ({ app: "deutschpfad", version: STORE_VERSION, exportedAt: new Date().toISOString(), data });
