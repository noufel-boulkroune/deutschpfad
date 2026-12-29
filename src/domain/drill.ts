/**
 * What is worth drilling, and which wrong answers are fair (owner feedback 2026-12-29).
 *
 * - Letters and sound rows ("N", "wa – we – wi") are a chart to tap and repeat, never quiz words.
 * - Wrong options are of the same KIND as the answer (countries with countries, numbers with numbers),
 *   so a question can't be solved by spotting the only country in the list.
 * Pure, unit tested.
 */
import { isRealSentence } from "./examples";

/** A word or sentence that can be quizzed: not a single letter, not a letter / syllable row. */
export const isDrillable = (de: string): boolean => !/^\p{L}$/u.test(de.trim()) && isRealSentence(de);

export type Kind =
  | "country" | "language" | "number" | "day" | "month" | "colour" | "question" | "pronoun"
  | "sentence" | "der" | "die" | "das" | "verb" | "other";

const set = (s: string) => new Set(s.split(" "));
const COUNTRIES = set("Deutschland Algerien Frankreich Spanien Italien England Marokko Tunesien Ägypten Österreich Schweiz Türkei");
const LANGUAGES = set("Deutsch Arabisch Französisch Spanisch Italienisch Englisch Türkisch Tamazight");
const DAYS = set("Montag Dienstag Mittwoch Donnerstag Freitag Samstag Sonntag");
const MONTHS = set("Januar Februar März April Mai Juni Juli August September Oktober November Dezember");
const COLOURS = set("rot blau grün gelb schwarz weiß braun grau orange lila rosa");
const PRONOUNS = set("ich du er sie es wir ihr Sie mich dich mir dir Ihnen mein dein");
const NUMBER = /^(null|eins|ein|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn|elf|zwölf|hundert|tausend|(\p{Ll}*(zehn|zig|ßig|hundert|tausend)))$/u;

/** The kind of a German word, phrase or single token. */
export function kindOfWord(de: string): Kind {
  const s = de.trim();
  const bare = s.replace(/^(der|die|das) /, "").split(/\s*[/–]\s*/)[0].replace(/[.?!]+$/, "");
  if (COUNTRIES.has(bare)) return "country";
  if (LANGUAGES.has(bare)) return "language";
  if (DAYS.has(bare)) return "day";
  if (MONTHS.has(bare)) return "month";
  if (/^\p{L}+\?$/u.test(s)) return "question";
  const article = /^(der|die|das) /.exec(s);
  if (article) return article[1] as Kind;
  if (/[.?!]$/.test(s)) return "sentence";
  if (PRONOUNS.has(bare)) return "pronoun";
  if (NUMBER.test(bare)) return "number";
  if (COLOURS.has(bare)) return "colour";
  const last = bare.split(" ").pop()!;
  if (/^\p{Ll}+(en|ern|eln)$/u.test(last)) return "verb";
  return "other";
}

const NOUN = new Set<Kind>(["der", "die", "das"]);
/** 0 = same kind, 1 = close (two nouns), 2 = different. */
export function kindDistance(a: string, b: string): 0 | 1 | 2 {
  const x = kindOfWord(a), y = kindOfWord(b);
  return x === y ? 0 : NOUN.has(x) && NOUN.has(y) ? 1 : 2;
}

/** Stable sort: options of the answer's kind first, the rest keep their (already shuffled) order. */
export const byKind = <T>(answer: string, pool: readonly T[], de: (t: T) => string): T[] =>
  pool.map((t, i) => ({ t, i, d: kindDistance(answer, de(t)) })).sort((a, b) => a.d - b.d || a.i - b.i).map((x) => x.t);

function distance(a: string, b: string): number {
  const d = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return d[b.length];
}

/** Words that fit almost any gap ("Ich wohne auch in Oran." is right too): never a wrong option. */
const FITS_ANYWHERE = set("auch noch nur dann sehr gern hier heute jetzt schon");
/** "keine Zeit" / "deine Zeit" are both German: never mix these two families. */
const POSSESSIVE = /^(mein|dein)(e|en|em|er)?$/i;
const ARTICLE_LIKE = /^(k?ein)(e|en|em|er)?$/i;

/**
 * Tap options for a gap (instead of typing it): the answer + 2 wrong words. Same kind first, then
 * the closest spelling (so "sprichst" comes with "spricht"), written with the answer's capital letter.
 * Deterministic; the caller shuffles.
 */
export function fillOptions(accept: readonly string[], pool: readonly string[], n = 2): string[] {
  const answer = accept[0];
  const low = (s: string) => s.toLowerCase();
  const taken = new Set(accept.map(low));
  const capital = answer[0] !== answer[0].toLowerCase();
  const others = [...new Set(pool)]
    .filter((w) => !taken.has(low(w)) && /^\p{L}+$/u.test(w) && !FITS_ANYWHERE.has(low(w)) && !(ARTICLE_LIKE.test(answer) && POSSESSIVE.test(w)))
    .map((w) => ({ w, d: kindDistance(answer, w) + (capital === (w[0] !== w[0].toLowerCase()) ? 0 : 1.5), s: distance(low(answer), low(w)) / Math.max(answer.length, w.length) }))
    .sort((a, b) => a.d - b.d || a.s - b.s || a.w.localeCompare(b.w));
  const out: string[] = [];
  for (const o of others) if (out.length < n && !out.some((x) => low(x) === low(o.w))) out.push(o.w);
  return [answer, ...out];
}
