/**
 * One short practice session (owner feedback 2026-12-29): about 12 questions, half listening, a third
 * speaking, the rest reading / grammar. No sentence typing: dictation, writing and conjugation tables
 * are left out, and only one gap per session is typed (a little form filling, as in the A1 exam); the
 * other gaps are tapped. Pure, unit tested.
 */
import type { Exercise, FillExercise, Lesson } from "../content/types";
import { fillOptions, isDrillable } from "./drill";
import { generatePool } from "./exercisePool";
import { speakablePhrases, type QueueItem } from "./practice";
import { canCheckSpeech } from "./speech";

export const SESSION_SIZE = 12;
export const SPEAK_COUNT = 4;
export const LISTEN_COUNT = 6;
export const READ_COUNT = 2;

const TYPED_OUT: Exercise["type"][] = ["dictation", "write", "conjugate"];
const isListen = (e: Exercise) => e.type === "listen" || e.type === "pairs";

/** Words a gap option can be taken from. */
export const gapPool = (lessons: readonly Pick<Lesson, "words" | "phrases">[]): string[] =>
  [...new Set(lessons.flatMap((l) => [...l.words, ...l.phrases]).flatMap((e) => e.de.split(/[^\p{L}]+/u)).filter((w) => w.length > 1))];

function tapGap(ex: FillExercise, pool: readonly string[], rnd: () => number): Exercise {
  const opts = fillOptions(ex.accept, pool);
  if (opts.length < 2) return ex;
  const order = opts.map((o) => ({ o, k: rnd() })).sort((a, b) => a.k - b.k).map((x) => x.o);
  return { type: "choice", prompt: ex.prompt, options: order, answer: order.indexOf(opts[0]), explain: ex.explain };
}

/** Drops the sentence-typing kinds; the first gap stays typed, the others become taps. */
export function noTyping(items: readonly QueueItem[], pool: readonly string[], rnd: () => number = Math.random): QueueItem[] {
  let typed = 0;
  return items
    .filter((q) => !TYPED_OUT.includes(q.ex.type))
    .map((q) => (q.ex.type === "fill" && typed++ > 0 ? { key: q.key, ex: tapGap(q.ex, pool, rnd) } : q));
}

/** Weighted draw without replacement (Efraimidis–Spirakis). */
function draw(items: readonly QueueItem[], n: number, rnd: () => number, weight: (key: string) => number): QueueItem[] {
  return items
    .map((q) => ({ q, k: Math.pow(rnd(), 1 / Math.max(0.05, weight(q.key))) }))
    .sort((a, b) => b.k - a.k)
    .slice(0, Math.max(0, n))
    .map((x) => x.q);
}

/** Speaking drills from the lesson: sentences first, then single words. */
function sayItems(lesson: Lesson, n: number, rnd: () => number, taken: ReadonlySet<string>): QueueItem[] {
  const item = (e: { de: string; en: string; ar: string; fr?: string }): QueueItem => ({ key: `${lesson.id}#say:${e.de}`, ex: { type: "speak", text: e.de, translation: { en: e.en, ar: e.ar, fr: e.fr } } });
  const phrases = speakablePhrases(lesson).flatMap((de) => lesson.phrases.find((p) => p.de === de) ?? []);
  const words = lesson.words.filter((w) => w.de.length > 2 && isDrillable(w.de) && canCheckSpeech(w.de));
  const free = (list: typeof words) => list.filter((e) => !taken.has(e.de)).map((e) => ({ e, k: rnd() })).sort((a, b) => a.k - b.k).map((x) => x.e);
  const sentences = free(phrases), singles = free(words);
  // half sentences, half words; either makes up for the other
  const first = sentences.splice(0, Math.ceil(n / 2));
  return [...singles.splice(0, n - first.length), ...first, ...sentences, ...singles].slice(0, Math.max(0, n)).map(item);
}

/** Listen, listen, say, read, … so no two hard things come in a row. */
function mix(listen: QueueItem[], say: QueueItem[], read: QueueItem[]): QueueItem[] {
  const l = listen.slice(), s = say.slice(), r = read.slice();
  const out: QueueItem[] = [];
  while (l.length || s.length || r.length) {
    out.push(...l.splice(0, 2));
    out.push(...s.splice(0, 1));
    out.push(...r.splice(0, 1));
  }
  return out;
}

/** `own` = the lesson's hand-written exercises this session may use. */
export function shortSession(lesson: Lesson, own: readonly QueueItem[], opts: { speaking: boolean; seed?: () => number; weight?: (key: string) => number }): QueueItem[] {
  const rnd = opts.seed ?? Math.random;
  const weight = opts.weight ?? (() => 1);
  const pool = generatePool(lesson, rnd);
  const ownSay = own.filter((q) => q.ex.type === "speak");
  const ownListen = own.filter((q) => isListen(q.ex));
  const ownRead = own.filter((q) => q.ex.type !== "speak" && !isListen(q.ex) && !TYPED_OUT.includes(q.ex.type));

  const said = new Set(ownSay.flatMap((q) => (q.ex.type === "speak" ? [q.ex.text] : [])));
  const say = opts.speaking ? [...ownSay, ...sayItems(lesson, SPEAK_COUNT - ownSay.length, rnd, said)].slice(0, SPEAK_COUNT) : [];
  const listenWanted = LISTEN_COUNT + (opts.speaking ? 0 : 2);
  const listen = [...draw(ownListen, listenWanted, rnd, weight), ...draw(pool.filter((q) => isListen(q.ex)), listenWanted - ownListen.length, rnd, weight)];
  // reading / grammar: the lesson's own first; more only when there is too little to hear or say
  const readWanted = Math.max(READ_COUNT, SESSION_SIZE - say.length - listen.length);
  const read = draw(ownRead, readWanted, rnd, weight);
  if (read.length < readWanted) read.push(...draw(pool.filter((q) => q.ex.type === "choice" || q.ex.type === "match" || q.ex.type === "picture"), readWanted - read.length, rnd, weight));
  return noTyping(mix(listen, say, read), gapPool([lesson]), rnd);
}
