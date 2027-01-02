/**
 * "Can I do this?" — a one-minute check at the start of each topic (lesson). Passing it
 * (CHECK_PASS or better) skips the topic: its words go straight to the recognition stages.
 * Questions: hear a word → pick its meaning, plus a few of the lesson's own exercises.
 * The same file builds the quick check behind "I already know this" (buildQuickCheck).
 * Pure, unit tested.
 */
import type { Entry, Exercise, Lesson } from "../content/types";
import { byKind, isDrillable } from "./drill";
import { clash } from "./exercisePool";
import type { QueueItem } from "./practice";

export const CHECK_PASS = 80;
export const CHECK_SIZE = 5;

function sample<T>(arr: readonly T[], n: number, rnd: () => number): T[] {
  const a = arr.slice();
  const out: T[] = [];
  while (out.length < n && a.length) out.push(a.splice(Math.floor(rnd() * a.length), 1)[0]);
  return out;
}

/** Exercise types that work as a quick check (no speaking: it must work everywhere). */
const CHECKABLE: Exercise["type"][] = ["choice", "fill", "order", "listen", "match"];

/** "Hear a word → pick its meaning" questions (lessons with at least 4 distinct meanings). */
function listenWords(lesson: Lesson, n: number, key: (k: string) => string, rnd: () => number): QueueItem[] {
  const words = lesson.words.filter((w, i, a) => isDrillable(w.de) && a.findIndex((x) => x.en === w.en) === i);
  if (words.length < 4) return [];
  return sample(words, n, rnd).map((w: Entry) => {
    const others = byKind(w.de, sample(words.filter((x) => !clash(x, w)), words.length, rnd), (e) => e.de).slice(0, 3);
    const opts = sample([w, ...others], others.length + 1, rnd);
    return { key: key("w:" + w.de), ex: { type: "listen", audio: w.de, options: opts.map((x) => ({ en: x.en, ar: x.ar, fr: x.fr })), answer: opts.indexOf(w) } };
  });
}

/** `n` of the lesson's own checkable exercises, in lesson order. */
function ownExercises(lesson: Lesson, n: number, key: (k: string) => string, rnd: () => number): QueueItem[] {
  const own = lesson.exercises.map((ex, i) => ({ ex, i })).filter(({ ex }) => CHECKABLE.includes(ex.type));
  return sample(own, n, rnd).sort((a, b) => a.i - b.i).map(({ ex, i }) => ({ key: key(String(i)), ex }));
}

export function buildCheck(lesson: Lesson, rnd: () => number = Math.random): QueueItem[] {
  const key = (k: string) => `check:${lesson.id}#${k}`;
  const listen = listenWords(lesson, 3, key, rnd);
  return [...listen, ...ownExercises(lesson, CHECK_SIZE - listen.length, key, rnd)];
}

/** Quick check before skipping ("I already know this"): 5 questions for one lesson, 2 per lesson for a Stunde. */
export const QUICK_SIZE = 5;
export const QUICK_PER_LESSON = 2;

/**
 * The lesson's own exercises (random, no speaking); if a lesson has too few, "hear a word" questions
 * fill the gap. Pass = CHECK_PASS (4 of 5 right).
 */
export function buildQuickCheck(lessons: readonly Lesson[], rnd: () => number = Math.random): QueueItem[] {
  const per = lessons.length === 1 ? QUICK_SIZE : QUICK_PER_LESSON;
  return lessons.flatMap((lesson) => {
    const key = (k: string) => `quick:${lesson.id}#${k}`;
    const own = ownExercises(lesson, per, key, rnd);
    return [...own, ...listenWords(lesson, per - own.length, key, rnd)];
  });
}

export const checkPassed = (score: number) => score >= CHECK_PASS;
