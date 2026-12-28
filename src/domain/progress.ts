/**
 * Progress page numbers + Home's "today's plan" (U5.3, U5.4). Pure, unit tested.
 *
 * Gentle streak (owner's decision 2026-12-26): "days studied this week" and the longest run of days —
 * never a broken-streak warning, never a reset message, nothing about it on Home.
 */
import { addDays } from "./journey";

export interface DayLike { blocks?: number; answers?: number; seconds?: number; listened?: number; spoken?: number; learned?: number; planDone?: readonly string[] }

/** A day counts when the learner did anything (a block, an answer, listening or speaking). */
export const activeDay = (d: DayLike | undefined) => !!d && ((d.blocks ?? 0) > 0 || (d.answers ?? 0) > 0 || (d.listened ?? 0) >= 30 || (d.spoken ?? 0) > 0);

/** Days with activity in the last 7 days (today included). */
export function daysThisWeek(days: Record<string, DayLike>, today: string): number {
  let n = 0;
  for (let i = 0; i < 7; i++) if (activeDay(days[addDays(today, -i)])) n++;
  return n;
}

/** The longest run of consecutive active days, ever (a record to be proud of; it never "breaks"). */
export function longestRun(days: Record<string, DayLike>): number {
  const keys = Object.keys(days).filter((k) => activeDay(days[k])).sort();
  let best = 0, run = 0, prev: string | null = null;
  for (const k of keys) {
    run = prev && addDays(prev, 1) === k ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  }
  return best;
}

export const totalMinutes = (days: Record<string, DayLike>, field: "seconds" | "listened") => Math.round(Object.values(days).reduce((a, d) => a + (d[field] ?? 0), 0) / 60);
export const totalSpoken = (days: Record<string, DayLike>) => Object.values(days).reduce((a, d) => a + (d.spoken ?? 0), 0);

/* ── Today's plan (Home) ── */

export type PlanStepId = "learn" | "listen" | "speak" | "review";
export interface PlanStep { id: PlanStepId; minutes: number; done: boolean; href: string }

/**
 * Thresholds for a plan step to count as done today. A Stunde's dialogue or story lasts ~20–30 s:
 * hearing one of them once counts (fix round 2026-12-27; was 40 s = both, so "Listen now" came back).
 */
export const PLAN_DONE = { learnBlocks: 1, listenSeconds: 20, spoken: 3 } as const;

/**
 * Learn → Listen → Speak → Review, about 15–20 minutes, from where the learner is and what they miss.
 * `listenUnit`: the current Stunde with a dialogue/story (or null → the step is left out);
 * `speakHref`: today's weak-sound drill or the drills page; `reviewDue`: words to repeat or missed items exist.
 */
export function todayPlan(o: { today: DayLike | undefined; listenUnit: string | null; reviewDue: boolean }): PlanStep[] {
  const d = o.today ?? {};
  const steps: PlanStep[] = [
    // learn = a block on the path (not a review block, which also counts as a block)
    { id: "learn", minutes: 6, done: (d.learned ?? 0) >= PLAN_DONE.learnBlocks, href: "/continue" },
    ...(o.listenUnit ? [{ id: "listen" as const, minutes: 4, done: (d.listened ?? 0) >= PLAN_DONE.listenSeconds, href: `/listen/${o.listenUnit}` }] : []),
    { id: "speak", minutes: 4, done: (d.spoken ?? 0) >= PLAN_DONE.spoken, href: "/speak?start=today" }, // straight into today's drill
    // review = no words waiting, or a review block done today (missed words come back later, never a loop)
    // (answers from a learning block don't count as reviewing; blocks − learned = review blocks)
    { id: "review", minutes: 4, done: !o.reviewDue || (d.blocks ?? 0) - (d.learned ?? 0) >= 1, href: "/practice/review" },
  ];
  // a step finished on its own page today counts (e.g. the Listen page's questions, a drill without a microphone)
  return steps.map((s) => (d.planDone?.includes(s.id) ? { ...s, done: true } : s));
}

/** The plan's next step (the one obvious thing on Home), or null when today's plan is done. */
export const nextPlanStep = (plan: readonly PlanStep[]) => plan.find((s) => !s.done) ?? null;
export const planMinutes = (plan: readonly PlanStep[]) => plan.reduce((a, s) => a + s.minutes, 0);

/* ── Listening helpers (U5.1/5.2) ── */

/**
 * Karaoke: when each word of a sentence starts, spread over the clip by letter count (a word with more
 * letters takes longer) — good enough to follow along without word-level timestamps.
 */
export function wordTimings(words: readonly string[], durationSec: number): { start: number; end: number }[] {
  const weight = words.map((w) => Math.max(1, w.replace(/[^\p{L}]/gu, "").length) + 1.5);
  const total = weight.reduce((a, b) => a + b, 0) || 1;
  let t = 0;
  return weight.map((w) => { const start = t; t += (w / total) * durationSec; return { start, end: t }; });
}
