/**
 * More practice per lesson (U3.1): a larger pool of exercises generated from the lesson's own words
 * and phrases (so no new German is written), from which each practice session draws and rotates.
 * The lesson's hand-written exercises always come first. Pure, unit tested.
 *
 * Generated kinds (existing exercise types): hear a word → meaning, meaning → German word,
 * match, hear a sentence → meaning, gap-fill a lesson word inside a lesson sentence (with its
 * meaning as hint). No generated word-order tasks: many sentences allow two correct orders.
 * Keys are stable ("<lessonId>#gen:<kind>:<German>") so mistakes can be tracked per item.
 */
import type { Entry, Exercise, Lesson, Localized } from "../content/types";
import { headWord, isRealSentence } from "./examples";
import { buildQueue, type QueueItem } from "./practice";

/** Small seeded random generator (rotation must be reproducible in tests). */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(arr: readonly T[], rnd: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

const RLM = "\u200f";
const eq = (e: Entry): Localized => ({ en: `${e.de} = ${e.en}`, ar: `${RLM}${e.de} = ${e.ar}` });
/** One entry per meaning (two entries with the same meaning would make two right options). */
const byMeaning = (entries: readonly Entry[]) => entries.filter((e, i, a) => a.findIndex((x) => x.en === e.en || x.ar === e.ar) === i);

/** Options: the answer + up to 3 others, shuffled. Returns the options and the answer index. */
function options<T>(answer: T, others: readonly T[], rnd: () => number): { options: T[]; answer: number } {
  const opts = shuffle([answer, ...shuffle(others, rnd).slice(0, 3)], rnd);
  return { options: opts, answer: opts.indexOf(answer) };
}

/** Lesson words that are single vocabulary items (not letters, syllable rows or sentences). */
const vocab = (lesson: Lesson) => byMeaning(lesson.words.filter((w) => {
  // "der Lehrer / die Lehrerin" and "der Tisch – die Tische" count as one item; "wer?" is a word, not a sentence.
  const tokens = w.de.split(/\s+/).filter((t) => t !== "/" && t !== "–");
  return isRealSentence(w.de) && /\p{L}{2,}/u.test(w.de) && tokens.length <= 4 && !(tokens.length >= 3 && /[.?!]$/.test(w.de));
}));

/** Every generated exercise of a lesson (deterministic for a given rnd). */
export function generatePool(lesson: Lesson, rnd: () => number = Math.random, extra: readonly Exercise[] = []): QueueItem[] {
  const out: QueueItem[] = [];
  const key = (kind: string, id: string) => `${lesson.id}#gen:${kind}:${id}`;
  const words = vocab(lesson);
  const meaning = (e: Entry): Localized => ({ en: e.en, ar: e.ar });

  if (words.length >= 4) {
    for (const w of words) {
      const others = words.filter((x) => x !== w);
      const l = options(meaning(w), others.map(meaning), rnd);
      out.push({ key: key("listen", w.de), ex: { type: "listen", audio: w.de, options: l.options, answer: l.answer, explain: eq(w) } });
      const c = options(w.de, others.map((x) => x.de), rnd);
      out.push({ key: key("german", w.de), ex: { type: "choice", prompt: { en: `Which is “${w.en}” in German?`, ar: `ما «${w.ar}» بالألمانية؟` }, options: c.options, answer: c.answer, explain: eq(w) } });
    }
    // Groups of 4; a short rest (1–2 words) joins the last group (≤ 6 pairs).
    const groups: Entry[][] = [];
    for (let i = 0; i < words.length; i += 4) groups.push(words.slice(i, i + 4));
    if (groups.length > 1 && groups[groups.length - 1].length < 3) { const rest = groups.pop()!; groups[groups.length - 1].push(...rest); }
    for (const pairs of groups) {
      if (pairs.length < 3) continue;
      out.push({ key: key("match", pairs.map((p) => p.de).join("|")), ex: { type: "match", pairs, explain: { en: pairs.map((p) => `${p.de} = ${p.en}`).join(" · "), ar: pairs.map((p) => `${RLM}${p.de} = ${p.ar}`).join(" · ") } } });
    }
  }

  const sentences = byMeaning(lesson.phrases.filter((p) => isRealSentence(p.de)));
  if (sentences.length >= 3) {
    for (const p of sentences) {
      const l = options(meaning(p), sentences.filter((x) => x !== p).map(meaning), rnd);
      out.push({ key: key("hear", p.de), ex: { type: "listen", audio: p.de, options: l.options, answer: l.answer, explain: eq(p) } });
    }
  }

  // Gap-fill: a lesson word (its head, e.g. "Kaffee" of "der Kaffee") inside a lesson sentence; the meaning is the hint.
  for (const p of sentences) {
    const tokens = p.de.split(/\s+/);
    for (const w of words) {
      const head = headWord(w.de);
      if (head.includes(" ") || head.length < 3) continue;
      const i = tokens.findIndex((t) => t.replace(/[.,!?;:]+$/, "") === head);
      if (i < 0) continue;
      const tail = tokens[i].slice(head.length);
      const gapped = [...tokens.slice(0, i), "___" + tail, ...tokens.slice(i + 1)].join(" ");
      out.push({ key: key("fill", p.de), ex: { type: "fill", prompt: { en: `${gapped} (${w.en})`, ar: `${RLM}${gapped} (${w.ar})` }, accept: [head], explain: eq(p) } });
      break;
    }
  }

  extra.forEach((ex, i) => out.push({ key: key(ex.type, String(i)), ex }));
  return out;
}

/** Practice session size for a lesson's Practice step (hand-written + pool). */
export const PRACTICE_SET_SIZE = 24;

/** Order in which generated kinds appear: recognise first, produce last. */
const ORDER: Exercise["type"][] = ["listen", "match", "choice", "fill", "order", "speak"];
const rank = (ex: Exercise) => { const i = ORDER.indexOf(ex.type); return i < 0 ? ORDER.length - 1 : i; };

/**
 * One practice session: the lesson's own exercises first (and its speaking drills last, see
 * buildQueue), then pool items up to PRACTICE_SET_SIZE, drawn with `weight` (U3.4: mistakes come
 * back more often, mastered items less) and a seed so each session rotates.
 */
export function practiceSet(lesson: Lesson, opts: { speaking: boolean; seed?: number; size?: number; weight?: (key: string) => number; extra?: readonly Exercise[] }): QueueItem[] {
  const rnd = seededRandom(opts.seed ?? Math.floor(Math.random() * 1e9));
  const own = buildQueue(lesson, { speaking: opts.speaking, pick: (n) => Math.floor(rnd() * n) });
  const speak = own.filter((q) => q.key.includes("#say:"));
  const base = own.filter((q) => !q.key.includes("#say:"));
  const room = Math.max(0, (opts.size ?? PRACTICE_SET_SIZE) - own.length);
  const pool = generatePool(lesson, rnd, opts.extra).filter((q) => opts.speaking || q.ex.type !== "speak");
  // Weighted draw without replacement (Efraimidis–Spirakis): key = rnd^(1/weight).
  const w = opts.weight ?? (() => 1);
  const picked = pool
    .map((q) => ({ q, k: Math.pow(rnd(), 1 / Math.max(0.05, w(q.key))) }))
    .sort((a, b) => b.k - a.k)
    .slice(0, room)
    .map((x) => x.q)
    .sort((a, b) => rank(a.ex) - rank(b.ex));
  return [...base, ...picked, ...speak];
}
