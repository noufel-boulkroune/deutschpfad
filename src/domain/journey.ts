/**
 * Learning-journey rules: streaks, daily goal, XP and lesson flow.
 * Pure functions over plain data; the store calls them.
 */

/** Local calendar day as YYYY-MM-DD (not UTC, so streaks follow the learner's clock). */
export function dayKey(d: Date | number = Date.now()): string {
  const x = new Date(d);
  const m = String(x.getMonth() + 1).padStart(2, "0");
  const day = String(x.getDate()).padStart(2, "0");
  return `${x.getFullYear()}-${m}-${day}`;
}

export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split("-").map(Number);
  return dayKey(new Date(y, m - 1, d + n));
}

export interface Streak {
  last: string;
  count: number;
}

/** Register activity today. */
export function touchStreak(s: Streak, today = dayKey()): Streak {
  if (s.last === today) return s;
  return { last: today, count: s.last === addDays(today, -1) ? s.count + 1 : 1 };
}

/** Streak to show (0 if the learner missed yesterday). */
export const currentStreak = (s: Streak, today = dayKey()) =>
  s.last === today || s.last === addDays(today, -1) ? s.count : 0;

/** XP awarded per activity. Tuned so that the default goal (30) ≈ 15 minutes. */
export const XP = {
  lessonStep: 3,
  exerciseCorrect: 2,
  lessonDone: 10,
  review: 1,
  newWord: 2,
  spokenGood: 2,
} as const;

export const STEPS = ["words", "phrases", "grammar", "practice", "done"] as const;
export type Step = (typeof STEPS)[number];

/** Steps a lesson has (lessons without a word list skip the Words step). */
export const stepsOf = (lesson: { words: unknown[] }): Step[] => STEPS.filter((s) => !(s === "words" && !lesson.words.length));
