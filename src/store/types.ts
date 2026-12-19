import type { LearningStyleSetting, WordCard } from "../domain/ladder";
import type { Streak } from "../domain/journey";

export type Lang = "en" | "ar";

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
  /** Daily XP goal. */
  dailyGoal: number;
  /** New words introduced per day. null = as many as I want. */
  newPerDay: number | null;
  /** The learner has chosen newPerDay (we ask once). */
  newPerDayChosen: boolean;
  /** "Beginner — learn first, test later" / "Advanced — recall first"; auto = by level (beginner up to A2). */
  learningStyle: LearningStyleSetting;
}

export interface LessonProgress {
  /** Furthest step index reached. */
  step: number;
  done: boolean;
  /** Best practice score, 0–100. */
  best: number;
  completedAt?: number;
}

export interface DayLog {
  xp: number;
  reviews: number;
  lessons: number;
  spoken: number;
  /** New words met today (first MEET, or first grade in the advanced style). */
  newCards: number;
  /** Extra new words allowed today ("Learn 5 more"). */
  bonusNew: number;
}

export interface Mistake {
  count: number;
  last: number;
}

/** Habit per Stunde: watched the class video, then practised it. */
export interface UnitProgress {
  watched?: number;
  practised?: number;
  /** Best practice score, 0–100. */
  best?: number;
  /** How many times practised. */
  sessions?: number;
}

export interface Link {
  title: string;
  url: string;
}

/** Everything that is saved. Bump STORE_VERSION and add a migration when this changes. */
export interface PersistedData {
  settings: Settings;
  lessons: Record<string, LessonProgress>;
  /** Stunde habit: watch → practise. */
  units: Record<string, UnitProgress>;
  /** Review cards. Id is "w:<German>" for words, "p:<German>" for phrases. */
  cards: Record<string, WordCard>;
  days: Record<string, DayLog>;
  streak: Streak;
  /** Exercises answered wrong: "<lessonId>#<index>". */
  mistakes: Record<string, Mistake>;
  links: Link[];
  classCode: string | null;
}

export const STORE_VERSION = 3;
export const STORE_KEY = "deutschpfad.store";
export const LEGACY_KEY = "deutschpfad.v1";

export const defaultData = (): PersistedData => ({
  settings: { lang: "en", rate: 0.9, voice: "", welcomed: false, sfx: true, pronScoring: null, dailyGoal: 30, newPerDay: 5, newPerDayChosen: false, learningStyle: "auto" },
  lessons: {},
  units: {},
  cards: {},
  days: {},
  streak: { last: "", count: 0 },
  mistakes: {},
  links: [],
  classCode: null,
});
