/**
 * Flexible pace (owner's decision 2026-12-24): no daily limit, no streak, no lock.
 * - An optional study plan (days of the week + minutes) gives an estimated finish date.
 * - The number of new words per block is suggested from recent accuracy; the learner can change it.
 * Pure functions over plain data, unit tested.
 */
import { addDays, dayKey } from "./journey";

/** 0 = Sunday … 6 = Saturday (Date.getDay()). */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface StudyPlan {
  days: Weekday[];
  /** Minutes per study day (5 … 180). */
  minutes: number;
  updatedAt: number;
}

/** One learning block takes about this long. */
export const BLOCK_MINUTES = 5;
/** Reviews on top of new material (words come back a few times). */
export const REVIEW_OVERHEAD = 0.35;
export const PLAN_MINUTES = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180] as const;

/** Minutes still needed for `blocks` learning blocks, reviews included. */
export const minutesFor = (blocks: number) => Math.round(blocks * BLOCK_MINUTES * (1 + REVIEW_OVERHEAD));

/**
 * The day the plan would finish `minutes` of work, starting today (if today is a study day).
 * null when the plan has no days or no minutes. Never more than ~5 years out.
 */
export function finishDate(minutes: number, plan: Pick<StudyPlan, "days" | "minutes"> | null, from = dayKey()): string | null {
  if (!plan || !plan.days.length || plan.minutes <= 0) return null;
  if (minutes <= 0) return from;
  let left = minutes;
  let day = from;
  for (let i = 0; i < 366 * 5; i++) {
    const [y, m, d] = day.split("-").map(Number);
    if (plan.days.includes(new Date(y, m - 1, d).getDay() as Weekday)) {
      left -= plan.minutes;
      if (left <= 0) return day;
    }
    day = addDays(day, 1);
  }
  return null;
}

/** Study minutes per week in a plan. */
export const weeklyMinutes = (plan: Pick<StudyPlan, "days" | "minutes">) => plan.days.length * plan.minutes;

export const NEW_WORDS_MIN = 2;
export const NEW_WORDS_MAX = 5;
export const NEW_WORDS_OPTIONS = [2, 3, 4, 5] as const;

interface DayStats { answers?: number; correct?: number }

/**
 * Suggested new words per block, from the last 7 days' first-attempt accuracy:
 * ≥ 90 % → 5, ≥ 75 % → 4, ≥ 60 % → 3, else 2. No data yet → 4.
 * Many words waiting for review (after a break) → one fewer, so nothing piles up.
 */
export function suggestNewWords(days: Record<string, DayStats>, waitingReviews = 0, today = dayKey()): { n: number; accuracy: number | null } {
  let answers = 0, correct = 0;
  for (let i = 0; i < 7; i++) {
    const d = days[addDays(today, -i)];
    answers += d?.answers ?? 0;
    correct += d?.correct ?? 0;
  }
  const accuracy = answers >= 10 ? correct / answers : null;
  let n = accuracy == null ? 4 : accuracy >= 0.9 ? 5 : accuracy >= 0.75 ? 4 : accuracy >= 0.6 ? 3 : 2;
  if (waitingReviews > 30) n -= 1;
  return { n: Math.max(NEW_WORDS_MIN, Math.min(NEW_WORDS_MAX, n)), accuracy };
}

/** The learner's choice, or the suggestion. */
export const newWordsPerBlock = (setting: number | null, suggested: number) =>
  setting == null ? suggested : Math.max(NEW_WORDS_MIN, Math.min(NEW_WORDS_MAX, Math.round(setting)));

/** Days since the last activity (null = never). Used for a friendly "welcome back", never for guilt. */
export function daysAway(days: Record<string, { blocks?: number; answers?: number; newCards?: number }>, today = dayKey()): number | null {
  const active = Object.keys(days).filter((k) => k < today && ((days[k].blocks ?? 0) + (days[k].answers ?? 0) + (days[k].newCards ?? 0)) > 0).sort();
  const last = active[active.length - 1];
  if (!last) return null;
  const [y1, m1, d1] = last.split("-").map(Number);
  const [y2, m2, d2] = today.split("-").map(Number);
  return Math.round((new Date(y2, m2 - 1, d2).getTime() - new Date(y1, m1 - 1, d1).getTime()) / 86_400_000);
}
