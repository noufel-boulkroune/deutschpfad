/**
 * Practice for one Stunde, after watching its class video.
 * Built from the Stunde's lessons, three kinds of practice mixed together:
 *   words          hear a word, pick its meaning        (listen)
 *   pronunciation  hear it, then say it                 (speak)
 *   combination    hear a sentence, build it from tiles (order)
 * Pure and unit tested.
 */
import type { Entry, Exercise, Lesson } from "../content/types";
import type { QueueItem } from "./practice";
import { byKind, isDrillable } from "./drill";
import { clash } from "./exercisePool";
import { speakablePhrases } from "./practice";
import { canCheckSpeech } from "./speech";

export interface UnitPracticeOptions {
  speaking: boolean;
  rnd?: () => number;
  words?: number;
  speak?: number;
  build?: number;
}

function sample<T>(arr: T[], n: number, rnd: () => number): T[] {
  const a = arr.slice();
  const out: T[] = [];
  while (out.length < n && a.length) out.push(a.splice(Math.floor(rnd() * a.length), 1)[0]);
  return out;
}

/** "Wie heißt du?" → ["Wie", "heißt", "du", "?"] */
export function sentenceTiles(s: string): string[] {
  return s.replace(/([.?!,])/g, " $1").split(/\s+/).filter(Boolean);
}

export function buildUnitQueue(unitId: string, lessons: Lesson[], o: UnitPracticeOptions): QueueItem[] {
  const rnd = o.rnd ?? Math.random;
  const nWords = o.words ?? 5, nSpeak = o.speak ?? 3, nBuild = o.build ?? 4;
  const words: Entry[] = lessons.flatMap((l) => l.words).filter((w) => isDrillable(w.de));
  const phrases: Entry[] = lessons.flatMap((l) => l.phrases);
  const sentencePool = lessons.flatMap((l) => speakablePhrases(l)).filter((de, i, a) => a.indexOf(de) === i);
  const entryOf = (de: string) => phrases.find((p) => p.de === de)!;
  const key = (k: string) => `unit:${unitId}#${k}`;

  // 1. Words: hear it, pick the meaning (options from the same Stunde).
  const listen: QueueItem[] = sample(words, nWords, rnd).map((w) => {
    // same kind of word first (countries with countries), never two a learner can't tell apart
    const others: Entry[] = [];
    for (const x of byKind(w.de, sample(words, words.length, rnd), (e) => e.de)) {
      if (others.length < 3 && x !== w && !clash(x, w) && !others.some((o) => clash(o, x))) others.push(x);
    }
    const opts = sample([w, ...others], others.length + 1, rnd);
    const ex: Exercise = { type: "listen", audio: w.de, options: opts.map((x) => ({ en: x.en, ar: x.ar, fr: x.fr })), answer: opts.indexOf(w) };
    return { key: key("w:" + w.de), ex };
  });

  // 2. Pronunciation: short words and phrases to say.
  // Only what speech recognition can fairly check (no letters, no syllable drills).
  const speakPool = [...words.filter((w) => w.de.length > 2 && canCheckSpeech(w.de)), ...phrases.filter((p) => sentencePool.includes(p.de))];
  const speak: QueueItem[] = o.speaking
    ? sample(speakPool, nSpeak, rnd).map((e) => ({ key: key("s:" + e.de), ex: { type: "speak", text: e.de, translation: { en: e.en, ar: e.ar, fr: e.fr } } as Exercise }))
    : [];

  // 3. Combination: hear a sentence, then build it.
  const build: QueueItem[] = sample(sentencePool, nBuild, rnd).map((de) => {
    const e = entryOf(de);
    return { key: key("o:" + de), ex: { type: "order", words: sentenceTiles(de), translation: { en: e.en, ar: e.ar, fr: e.fr } } as Exercise };
  });

  // Easy → harder, interleaved: listen, listen, speak, build, …
  const out: QueueItem[] = [];
  while (listen.length || speak.length || build.length) {
    out.push(...listen.splice(0, 2));
    if (speak.length) out.push(speak.shift()!);
    if (build.length) out.push(build.shift()!);
  }
  return out;
}
