import type { WordCard } from "../domain/ladder";
import type { StudyPlan } from "../domain/plan";
import type { SkillStat } from "../domain/skills";

export type Lang = "en" | "ar" | "fr";
export const NEXT_LANG: Record<Lang, Lang> = { en: "ar", ar: "fr", fr: "en" };
export const asLang = (v: unknown): Lang => (v === "ar" || v === "fr" ? v : "en");

export interface Settings {
  lang: Lang;
  /** Playback speed for normal audio, 0.6–1.2. */
  rate: number;
  /** Preferred browser voice (only used when no recorded audio exists). */
  voice: string;
  welcomed: boolean;
  /** Short right/wrong sounds after answers. */
  sfx: boolean;
  /** Detailed pronunciation scoring via Azure (sends the recording). null = not asked yet. */
  pronScoring: boolean | null;
  /** New words in one learning block. null = automatic (suggested from recent accuracy). */
  newWords: number | null;
  /** Optional daily goal in minutes (5 / 10 / 15 / 20); 0 or absent = off (owner decision 2026-12-28: calm ring, never a guilt message). */
  dailyGoal?: number;
  /** When the learner last changed a setting (U6 sync: newest settings win; absent = never changed, defaults). */
  updatedAt?: number;
}

/** Result of a topic's "Can I do this?" check. */
export type TopicCheck = { at: number; score: number; passed: boolean } | { at: number; skipped: true };

export interface LessonProgress {
  /** Furthest step reached when browsing the lesson freely (Words → Phrases → Grammar → Practice). */
  step: number;
  done: boolean;
  /** Best practice score, 0–100. */
  best: number;
  completedAt?: number;
  /** Learning blocks finished on the guided path: "phrases:0", "grammar", "practice:1"… */
  blocks?: string[];
  /** Score per practice part ("practice:0" → 80). */
  partScores?: Record<string, number>;
  /** The "Can I do this?" check at the start of the topic. */
  check?: TopicCheck;
  /** Finished by passing a check ("Can I do this?" or the quick check): its words aren't taught again. */
  known?: boolean;
  /** "I already know this": when the lesson was skipped (ms). Counts as finished, shown as "Skipped", undo any time (v5). */
  skipped?: number;
  /** The learner answered "Mark the earlier lessons as known?" for this lesson: don't ask again (v5). */
  skipAsked?: boolean;
  updatedAt?: number;
}

/** One calendar day of activity. Used for the new-words suggestion and the plan — never for streaks. */
export interface DayLog {
  /** Learning blocks finished. */
  blocks: number;
  /** Graded answers and how many were right (first attempts). */
  answers: number;
  correct: number;
  /** New words met. */
  newCards: number;
  /** Seconds spent in learning blocks. */
  seconds: number;
  /** Seconds of German listened to in dialogues / stories (U5, v8). */
  listened?: number;
  /** Learning blocks on the path (not review / free practice) — "Learn" in today's plan (U5). */
  learned?: number;
  /** Sentences the learner said out loud (pronunciation loop, "Say it", voice conversation) (U5, v8). */
  spoken?: number;
  /** Today's plan steps finished on their own page (Listen page heard / answered, Speak drill finished) — fix round 2026-12-27. */
  planDone?: ("learn" | "listen" | "speak" | "review")[];
  updatedAt?: number;
}

/** One exercise item's history (U3.4). `count` = mistakes; `right` / `streak` since v7 (right answers are logged too). */
export interface Mistake {
  count: number;
  last: number;
  right?: number;
  streak?: number;
}

/** A Stunde (class session) practised as a whole. */
export interface UnitProgress {
  practised?: number;
  /** Best practice score, 0–100. */
  best?: number;
  /** How many times practised. */
  sessions?: number;
  /** Seconds of this Stunde's dialogue + story heard (Listen page; "Where am I?" shows Listen done). */
  listened?: number;
  updatedAt?: number;
}

/** Extra practice packs (W vs V, ihr/er/du, Introduce yourself). */
export interface PackProgress {
  done: boolean;
  best: number;
  completedAt?: number;
  updatedAt?: number;
}

export interface Link {
  title: string;
  url: string;
}

/** Who and when: lets local progress move to an account later. */
export interface Meta {
  /** Random id of this device's copy of the data (not a person). */
  deviceId: string;
  createdAt: number;
  updatedAt: number;
  /* Sync bookkeeping (U6): so a merge keeps deletions instead of bringing things back. */
  /** "Reset progress" time: records older than this are dropped from the other copy. */
  resetAt?: number;
  /** When the study plan was removed (a plan older than this is gone). */
  planClearedAt?: number;
  /** When the links list last changed (the newer list wins as a whole). */
  linksAt?: number;
  /** When the class code was entered or forgotten (2026-12-28: it syncs in the learner's own account row; the newer choice wins, "forgotten" too). */
  classCodeAt?: number;
  /** Cards removed on purpose (undo skip) → when; a card not changed since then stays removed. */
  removedCards?: Record<string, number>;
}

/**
 * Everything that is saved and exported. Bump STORE_VERSION and add a migration when this changes.
 * Device-only data (videos you attach yourself, AI keys, the "introduce yourself" details) is NOT here: it lives in
 * src/services/device and never leaves this device.
 */
export interface PersistedData {
  meta: Meta;
  settings: Settings;
  /** Optional study plan (days + minutes). null = no plan. */
  plan: StudyPlan | null;
  lessons: Record<string, LessonProgress>;
  units: Record<string, UnitProgress>;
  packs: Record<string, PackProgress>;
  /** Review cards. Id is "w:<German>" for words, "p:<German>" for phrases. */
  cards: Record<string, WordCard>;
  /** Activity per local day ("YYYY-MM-DD"). */
  days: Record<string, DayLog>;
  /** Exercise items answered (wrong or right): "<lessonId>#<index>" / "<lessonId>#gen:…". Mistakes have count > 0. */
  mistakes: Record<string, Mistake>;
  /** Right/wrong per skill tag ("sound:w", "grammar:akkusativ", "type:dictation"): domain/skills.ts. v7. */
  skills: Record<string, SkillStat>;
  links: Link[];
  /** Class code that unlocks the class videos + teacher's notes (public/class-locked.js). */
  classCode: string | null;
}

export const STORE_VERSION = 8;

/** The "Grundlagen" mini-lessons (unit g0, before Stunde 0). v6: learners who already had progress get them as skipped. */
export const FOUNDATION_LESSON_IDS = Array.from({ length: 10 }, (_, i) => `a11-g${String(i + 1).padStart(2, "0")}`);
export const STORE_KEY = "deutschpfad.store";
export const LEGACY_KEY = "deutschpfad.v1";

/** A random id (crypto when available). */
export function newId(): string {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  return "d-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export const defaultSettings = (): Settings => ({ lang: "en", rate: 0.9, voice: "", welcomed: false, sfx: true, pronScoring: null, newWords: null });

export const defaultData = (now = Date.now()): PersistedData => ({
  meta: { deviceId: newId(), createdAt: now, updatedAt: now },
  settings: defaultSettings(),
  plan: null,
  lessons: {},
  units: {},
  packs: {},
  cards: {},
  days: {},
  mistakes: {},
  skills: {},
  links: [],
  classCode: null,
});

export const emptyDay = (): DayLog => ({ blocks: 0, answers: 0, correct: 0, newCards: 0, seconds: 0 });
