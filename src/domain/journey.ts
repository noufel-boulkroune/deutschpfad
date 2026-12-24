/**
 * Calendar days and the lesson's own step order (free browsing). Pure functions over plain data.
 * There are no streaks or XP on purpose (owner's decision 2026-12-24: no guilt after missed days).
 */

/** Local calendar day as YYYY-MM-DD (not UTC, so days follow the learner's clock). */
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

export const STEPS = ["words", "phrases", "grammar", "practice", "done"] as const;
export type Step = (typeof STEPS)[number];

/** Steps a lesson has (lessons without a word list skip the Words step). */
export const stepsOf = (lesson: { words: unknown[] }): Step[] => STEPS.filter((s) => !(s === "words" && !lesson.words.length));
