/**
 * "Can I do this?" — a one-minute check at the start of each topic (lesson). Passing it
 * (CHECK_PASS or better) skips the topic: its words go straight to the recognition stages.
 * Questions: hear a word → pick its meaning, plus a few of the lesson's own exercises.
 * Pure, unit tested.
 */
import type { Entry, Exercise, Lesson } from "../content/types";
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

export function buildCheck(lesson: Lesson, rnd: () => number = Math.random): QueueItem[] {
  const key = (k: string) => `check:${lesson.id}#${k}`;
  const words = lesson.words.filter((w, i, a) => a.findIndex((x) => x.en === w.en) === i);
  const nWords = words.length >= 4 ? 3 : 0;
  const listen: QueueItem[] = sample(words, nWords, rnd).map((w: Entry) => {
    const others = sample(words.filter((x) => x.en !== w.en), 3, rnd);
    const opts = sample([w, ...others], others.length + 1, rnd);
    return { key: key("w:" + w.de), ex: { type: "listen", audio: w.de, options: opts.map((x) => ({ en: x.en, ar: x.ar })), answer: opts.indexOf(w) } };
  });
  const own = lesson.exercises.map((ex, i) => ({ ex, i })).filter(({ ex }) => CHECKABLE.includes(ex.type));
  const picked = sample(own, CHECK_SIZE - listen.length, rnd).sort((a, b) => a.i - b.i);
  return [...listen, ...picked.map(({ ex, i }) => ({ key: key(String(i)), ex }))];
}

export const checkPassed = (score: number) => score >= CHECK_PASS;
