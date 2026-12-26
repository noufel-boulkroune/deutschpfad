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
import { conjugate, PERSONS } from "./conjugation";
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

/** The meaning without a trailing note: "you (formal)" → "you". */
const baseMeaning = (m: string) => m.replace(/\s*\([^)]*\)\s*$/, "").trim().toLowerCase();
/**
 * Two entries can't both be options of one question when a learner couldn't tell them apart:
 * same sound (sie / Sie) or the same core meaning (du "you" / Sie "you (formal)" / ihr "you (many…)").
 */
export const clash = (a: Entry, b: Entry) => a.de.toLowerCase() === b.de.toLowerCase() || baseMeaning(a.en) === baseMeaning(b.en) || baseMeaning(a.ar) === baseMeaning(b.ar);
/** Same words in another order ("Heute lerne ich Deutsch." / "Ich lerne heute Deutsch."): never options for each other. */
const sameWords = (a: string, b: string) => a.toLowerCase().replace(/[.,!?;:]/g, "").split(/\s+/).sort().join(" ") === b.toLowerCase().replace(/[.,!?;:]/g, "").split(/\s+/).sort().join(" ");

/** Up to 3 distractor entries that clash neither with the answer nor with each other. */
function distractors(answer: Entry, pool: readonly Entry[], rnd: () => number, also: (a: Entry, b: Entry) => boolean = () => false): Entry[] {
  const out: Entry[] = [];
  for (const e of shuffle(pool, rnd)) {
    if (out.length >= 3) break;
    if (e === answer || clash(e, answer) || also(e, answer) || out.some((o) => clash(o, e) || also(o, e))) continue;
    out.push(e);
  }
  return out;
}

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
      const others = distractors(w, words, rnd);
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
      const l = options(meaning(p), distractors(p, sentences, rnd, (a, b) => sameWords(a.de, b.de)).map(meaning), rnd);
      out.push({ key: key("hear", p.de), ex: { type: "listen", audio: p.de, options: l.options, answer: l.answer, explain: eq(p) } });
    }
  }

  // Gap-fill: a lesson word (its head, e.g. "Kaffee" of "der Kaffee") inside a lesson sentence; the meaning is the hint.
  for (const p of sentences) {
    const tokens = p.de.split(/\s+/);
    for (const w of words) {
      const head = headWord(w.de);
      if (head.includes(" ") || head.length < 3) continue;
      // "Sie" vs "sie": at the start of a sentence they look the same — never gap a word with a case twin.
      if (words.some((x) => headWord(x.de) !== head && headWord(x.de).toLowerCase() === head.toLowerCase())) continue;
      const i = tokens.findIndex((t) => t.replace(/[.,!?;:]+$/, "") === head);
      if (i < 0) continue;
      if (i === 0 && head === "Sie") continue; // "___ arbeitet …": Sie (you) or sie (she)? The capital hides it.
      const tail = tokens[i].slice(head.length);
      const gapped = [...tokens.slice(0, i), "___" + tail, ...tokens.slice(i + 1)].join(" ");
      out.push({ key: key("fill", p.de), ex: { type: "fill", prompt: { en: `${gapped} (${w.en})`, ar: `${RLM}${gapped} (${w.ar})` }, accept: [head], explain: eq(p) } });
      break;
    }
  }

  // U3.2 — dictation: short real sentences (heard first, then typed).
  for (const p of sentences) {
    const n = p.de.split(/\s+/).length;
    if (n >= 2 && n <= 7 && !/\d/.test(p.de)) out.push({ key: key("dictation", p.de), ex: { type: "dictation", text: p.de, translation: meaning(p), explain: eq(p) } });
  }

  // der / die / das sorting: singular nouns with one article (no plural-only words like die Kinder / die Haare).
  const nouns = words.filter((w) => /^(der|die|das) [A-ZÄÖÜ][\p{L}-]+$/u.test(w.de) && !PLURAL_LIKE.test(w.en) && !PLURAL_DE.has(headWord(w.de)));
  for (let i = 0; i + 4 <= nouns.length && i < 12; i += 6) {
    const group = nouns.slice(i, i + 6);
    if (new Set(group.map((n) => n.de.split(" ")[0])).size < 2) continue; // all one gender = no sorting
    out.push({ key: key("sort", group.map((n) => n.de).join("|")), ex: { type: "sort", nouns: group.map((n) => n.de), explain: { en: group.map((n) => n.de).join(" · "), ar: RLM + group.map((n) => n.de).join(" · ") } } });
  }

  // Find the mistake: a lesson sentence with one article swapped. Only where the sentence uses the noun's own
  // article (der/die/das) right before it, so the changed article is certainly wrong.
  for (const p of sentences) {
    const tokens = p.de.replace(/([.,!?;:])/g, " $1").split(/\s+/).filter(Boolean);
    for (const w of words) {
      const m = /^(der|die|das) ([A-ZÄÖÜ][\p{L}-]+)$/u.exec(w.de);
      if (!m) continue;
      const i = tokens.findIndex((t, k) => k > 0 ? t === m[1] && tokens[k + 1] === m[2] : t.toLowerCase() === m[1] && tokens[k + 1] === m[2]);
      if (i < 0) continue;
      const art = tokens[i];
      // der/das nouns in -er/-el/-en/-chen/-lein look the same in the plural: "die Fenster" would be right.
      const samePlural = m[1] !== "die" && /(er|el|en|chen|lein)$/.test(m[2]);
      const others = ARTICLE_LIST.filter((a) => a !== m[1] && !(samePlural && a === "die"));
      const swapped = others[Math.floor(rnd() * others.length)];
      const wrong = i === 0 ? swapped[0].toUpperCase() + swapped.slice(1) : swapped;
      const words2 = tokens.slice(); words2[i] = wrong;
      out.push({ key: key("mistake", p.de), ex: { type: "mistake", words: words2, wrong: i, fix: art, correct: p.de, explain: { en: `${w.de} (${w.en}) → ${art} ${m[2]}`, ar: `${RLM}${w.de} (${w.ar}) ← ${art} ${m[2]}` } } });
      break;
    }
  }

  // Conjugation tables for the lesson's verbs we know (3 blanks, the rest shown).
  for (const w of NO_CONJUGATION.has(lesson.id) ? [] : words) {
    const forms = conjugate(w.de);
    if (!forms) continue;
    const blanks = shuffle([0, 1, 2, 3, 4, 5], rnd).slice(0, 3);
    out.push({ key: key("conjugate", w.de), ex: { type: "conjugate", verb: w.de, rows: PERSONS.map((person, i) => ({ person, form: forms[i], given: !blanks.includes(i) })), explain: { en: `${w.de} = ${w.en}: ${PERSONS.map((pp, i) => `${pp} ${forms[i]}`).join(", ")}`, ar: `${RLM}${w.de} = ${w.ar}: ${PERSONS.map((pp, i) => `${pp} ${forms[i]}`).join("، ")}` } } });
  }

  // Picture → word: words with a visual cue (unique inside a lesson, see the content test).
  // Generic people / building emojis fit several words (👨 = Vater or Bruder?): not used as pictures.
  const pictured = words.filter((w) => w.visual && !(w.visual.kind === "emoji" && AMBIGUOUS_PICTURES.has(w.visual.value)));
  if (pictured.length >= 4) {
    for (const w of pictured) {
      const c = options(w.de, distractors(w, pictured, rnd).map((x) => x.de), rnd);
      out.push({ key: key("picture", w.de), ex: { type: "picture", visual: w.visual!, options: c.options, answer: c.answer, explain: eq(w) } });
    }
  }

  // Extras from extra/*.json (dialogue, writing, minimal pairs) + any passed in. Minimal pairs: which word is heard is random.
  [...(lesson.extra ?? []), ...extra].forEach((ex, i) => {
    const e: Exercise = ex.type === "pairs" ? { ...ex, answer: rnd() < 0.5 ? 0 : 1 } : ex;
    out.push({ key: key(ex.type, ex.type === "pairs" ? ex.options.join("|") : String(i)), ex: e });
  });
  return out;
}

const ARTICLE_LIST = ["der", "die", "das"] as const;
const AMBIGUOUS_PICTURES = new Set(["👨", "👩", "🧑", "👦", "👧", "👴", "👵", "👶", "🧒", "👱", "🏢", "🏬"]);
/** Conjugation tables only from the Präsens lesson on (Stunde 4) — and in the Grundlagen idea about verb endings. */
const NO_CONJUGATION = new Set(["a11-g01", "a11-g02", "a11-g03", "a11-g04", "a11-g05", "a11-g07", "a11-g08", "a11-g09", "a11-g10", "a11-00", "a11-01", "a11-02", "a11-03", "a11-04", "a11-05", "a11-06", "a11-08"]);
/** Meanings that are plural in English → the German is likely plural too (die Kinder, die Eltern, die Schuhe). */
const PLURAL_LIKE = /(s|children|people)$/i;
const PLURAL_DE = new Set(["Haare", "Leute", "Kinder", "Eltern", "Geschwister", "Großeltern"]);

/** Practice session size for a lesson's Practice step (hand-written + pool). */
export const PRACTICE_SET_SIZE = 24;

/** Order in which generated kinds appear: recognise first, produce last. */
const ORDER: Exercise["type"][] = ["listen", "picture", "pairs", "match", "choice", "sort", "dialogue", "fill", "mistake", "conjugate", "dictation", "order", "write", "speak"];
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

/**
 * Mixed review across several lessons (U3.3): a Stunde's lessons, or everything finished (weekly test).
 * Each lesson's own exercises and pool are candidates; `weight` (per item) and `lessonWeight` steer the draw
 * toward mistakes; no lesson takes more than its fair share + 2. Writing (self-graded) is left out, and
 * speaking when the device can't listen.
 */
export function mixedReview(lessons: readonly Lesson[], opts: { size: number; speaking: boolean; seed?: number; weight?: (key: string) => number; lessonWeight?: (lessonId: string) => number }): QueueItem[] {
  if (!lessons.length) return [];
  const rnd = seededRandom(opts.seed ?? Math.floor(Math.random() * 1e9));
  const w = opts.weight ?? (() => 1);
  const lw = opts.lessonWeight ?? (() => 1);
  const cap = Math.ceil(opts.size / lessons.length) + 2;
  const cands = lessons.flatMap((l) => [
    ...l.exercises.map((ex, i) => ({ key: `${l.id}#${i}`, ex })),
    ...generatePool(l, rnd),
  ].filter((q) => q.ex.type !== "write" && (opts.speaking || q.ex.type !== "speak")).map((q) => ({ q, lesson: l.id, k: Math.pow(rnd(), 1 / Math.max(0.05, w(q.key) * lw(l.id))) })));
  cands.sort((a, b) => b.k - a.k);
  const per = new Map<string, number>();
  const out: QueueItem[] = [];
  for (const c of cands) {
    if (out.length >= opts.size) break;
    if ((per.get(c.lesson) ?? 0) >= cap) continue;
    per.set(c.lesson, (per.get(c.lesson) ?? 0) + 1);
    out.push(c.q); // keys stay the lesson's own, so the mistakes log is shared with lesson practice
  }
  return out.sort((a, b) => rank(a.ex) - rank(b.ex));
}

/** Size of the weekly cumulative test. */
export const WEEKLY_TEST_SIZE = 20;
